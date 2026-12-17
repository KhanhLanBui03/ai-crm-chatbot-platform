package com.thesis.crm.sales.aftersale;

import com.thesis.crm.common.exception.BusinessException;
import com.thesis.crm.common.response.PageResponse;
import com.thesis.crm.engagement.realtime.RealtimeHub;
import com.thesis.crm.platform.service.EmailService;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.CreateTicketRequest;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.OrderDetail;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.OrderDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.SendOrderEmailResponse;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.TicketDto;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.UpdateOrderRequest;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.UpdateTicketRequest;
import com.thesis.crm.sales.catalog.CatalogDtos.CatalogItemDto;
import com.thesis.crm.sales.catalog.CatalogRepository;
import com.thesis.crm.sales.lead.LeadService.Actor;
import com.thesis.crm.security.TenantTransactionScope;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Sau chốt Thắng: đơn hàng tự sinh từ deal (chụp lại hạng mục) và phiếu hỗ trợ sau bán.
 *
 * <p>Luật:
 * <ul>
 *   <li>Mỗi deal chỉ có MỘT đơn (UNIQUE ở CSDL) — mở lại deal rồi thắng lần nữa không sinh trùng.
 *   <li>Đơn đi một chiều: Mới → Đang xử lý → Đã giao → Hoàn tất; Huỷ được từ Mới/Đang xử lý.
 *   <li>Cùng lúc sinh đơn, hệ thống tự mở MỘT phiếu {@code AFTER_SALES} hạn +7 ngày (nguồn AUTO)
 *       giao người phụ trách deal — để chăm sóc sau bán có chủ, có hạn, có trạng thái.
 *   <li>Phiếu bảo hành / đổi trả / khiếu nại do nhân viên mở thủ công, gắn đơn hoặc gắn khách.
 * </ul>
 */
@Service
public class AfterSaleService {

    private static final Logger log = LoggerFactory.getLogger(AfterSaleService.class);

    static final Set<String> TICKET_TYPES = Set.of("AFTER_SALES", "WARRANTY", "RETURN", "COMPLAINT", "OTHER");
    static final Set<String> TICKET_STATUSES = Set.of("OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED");
    static final Set<String> PRIORITIES = Set.of("LOW", "NORMAL", "HIGH");
    static final Map<String, List<String>> ORDER_NEXT = Map.of(
            "NEW", List.of("PROCESSING", "CANCELED"),
            "PROCESSING", List.of("DELIVERED", "CANCELED"),
            "DELIVERED", List.of("COMPLETED"),
            "COMPLETED", List.of(),
            "CANCELED", List.of());
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final int MAX_PAGE = 100;

    private final AfterSaleRepository repo;
    private final TenantTransactionScope scope;
    private final RealtimeHub realtimeHub;
    private final EmailService emailService;
    private final CatalogRepository catalog;

    public AfterSaleService(AfterSaleRepository repo, TenantTransactionScope scope,
                            RealtimeHub realtimeHub, EmailService emailService, CatalogRepository catalog) {
        this.repo = repo;
        this.scope = scope;
        this.realtimeHub = realtimeHub;
        this.emailService = emailService;
        this.catalog = catalog;
    }

    // ── sinh tự động khi deal Thắng ─────────────────────────────────────────────

    /**
     * Gọi TRONG transaction của {@code DealService.moveStage} (đã áp tenant). Không ném lỗi nghiệp vụ:
     * deal đã có đơn thì bỏ qua lặng lẽ.
     */
    public void sinhDonKhiThang(UUID tenantId, UUID dealId, UUID contactId, String dealTitle, BigDecimal dealAmount,
                                UUID ownerUserId, UUID actorUserId) {
        String code = "DH" + LocalDate.now(VN).format(DateTimeFormatter.BASIC_ISO_DATE) + "-" + ngauNhien(4);
        var orderId = repo.insertOrder(tenantId, dealId, contactId, code, dealTitle,
                AfterSaleRepository.soTien(dealAmount), ownerUserId);
        if (orderId.isEmpty()) {
            return;
        }
        long tongHangMuc = repo.snapshotItems(tenantId, dealId, orderId.get());
        if (tongHangMuc > 0) {
            repo.setOrderTotal(tenantId, orderId.get(), tongHangMuc);
        }
        adjustInventoryForOrder(tenantId, orderId.get(), -1);
        UUID phuTrach = ownerUserId != null ? ownerUserId : actorUserId;
        repo.insertTicket(tenantId, orderId.get(), contactId, maPhieu(), "AFTER_SALES",
                "Chăm sóc sau bán đơn " + code,
                "Gọi hỏi thăm khách sau khi giao đơn \"" + dealTitle
                        + "\", xác nhận đã nhận đủ hàng, mức độ hài lòng và nhu cầu bảo hành.",
                "NORMAL", phuTrach, Instant.now().plus(Duration.ofDays(7)), "AUTO", actorUserId);

        // Chốt Thắng xong thì tự gửi email xác nhận đơn cho khách — dùng lại đúng mẫu thư của nút gửi tay.
        guiEmailXacNhanTuDong(tenantId, orderId.get(), contactId, actorUserId);
    }

    /**
     * Tự gửi email xác nhận đơn ngay khi deal chốt Thắng. Chạy trong transaction của
     * {@code DealService.moveStage} nên chỉ đọc/ghi trong tenant đang mở.
     *
     * <p>Không được làm hỏng việc chốt deal: khách chưa có email thì bỏ qua lặng lẽ, mọi lỗi đọc dữ
     * liệu chỉ ghi log. Bản thân {@code guiXacNhanDonHang} là {@code @Async} và đã tự nuốt lỗi gửi thư.
     */
    private void guiEmailXacNhanTuDong(UUID tenantId, UUID orderId, UUID contactId, UUID actorUserId) {
        try {
            var emailOpt = repo.contactEmail(tenantId, contactId);
            if (emailOpt.isEmpty()) {
                log.info("ℹ️ Deal chốt Thắng nhưng khách (contact {}) chưa có email — bỏ qua gửi xác nhận đơn.",
                        contactId);
                return;
            }
            OrderDto order = repo.findOrder(tenantId, orderId).orElse(null);
            if (order == null) {
                return;
            }
            String email = emailOpt.get();
            String tenCty = repo.tenantName(tenantId);
            List<EmailService.OrderItemSummary> emailItems = repo.orderItems(tenantId, orderId).stream()
                    .map(i -> new EmailService.OrderItemSummary(
                            i.productName(), i.quantity(), i.unitPriceVnd(), i.lineTotalVnd()))
                    .toList();

            emailService.guiXacNhanDonHang(email, order.contactName(), tenCty, order.orderCode(),
                    order.title(), order.totalVnd(), emailItems);

            repo.markEmailSent(tenantId, orderId);
            repo.insertEmailActivity(tenantId, contactId, order.dealId(),
                    "Tự động gửi email xác nhận đơn " + order.orderCode(),
                    "Deal chốt Thắng — hệ thống tự gửi email xác nhận đơn " + order.orderCode()
                            + " tới " + email + ".",
                    actorUserId);
        } catch (Exception e) {
            log.error("❌ Lỗi khi tự gửi email xác nhận đơn (order {}): {}", orderId, e.getMessage());
        }
    }

    // ── đơn hàng ────────────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public PageResponse<OrderDto> listOrders(UUID tenantId, String status, String q, int page, int size) {
        scope.apply(tenantId);
        int p = Math.max(0, page);
        int s = Math.min(Math.max(1, size), MAX_PAGE);
        return PageResponse.of(repo.searchOrders(tenantId, status, q, p, s), p, s, repo.countOrders(tenantId, status, q));
    }

    @Transactional(readOnly = true)
    public OrderDetail orderDetail(UUID tenantId, UUID orderId) {
        scope.apply(tenantId);
        OrderDto o = repo.findOrder(tenantId, orderId).orElseThrow(AfterSaleService::notFound);
        return new OrderDetail(o, repo.orderItems(tenantId, orderId),
                repo.searchTickets(tenantId, null, orderId, null, 0, MAX_PAGE));
    }

    @Transactional
    public OrderDetail updateOrder(UUID tenantId, Actor actor, UUID orderId, UpdateOrderRequest req) {
        scope.apply(tenantId);
        OrderDto cur = repo.findOrder(tenantId, orderId).orElseThrow(AfterSaleService::notFound);
        if (!actor.admin() && cur.ownerUserId() != null && !cur.ownerUserId().equals(actor.userId())) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "NOT_OWNER",
                    "Đơn này do " + (cur.ownerName() == null ? "người khác" : cur.ownerName()) + " phụ trách.");
        }
        String status = req.status() == null || req.status().isBlank() ? cur.status() : req.status();
        if (!ORDER_NEXT.containsKey(status)) {
            throw invalid("INVALID_STATUS", "Trạng thái đơn không hợp lệ.");
        }
        if (!status.equals(cur.status()) && !ORDER_NEXT.get(cur.status()).contains(status)) {
            throw new BusinessException(HttpStatus.CONFLICT, "INVALID_TRANSITION",
                    "Không thể chuyển đơn từ " + cur.status() + " sang " + status + ".");
        }
        String note = req.note() == null ? cur.note() : req.note().trim();
        if (note != null && note.length() > 500) {
            throw invalid("NOTE_TOO_LONG", "Ghi chú tối đa 500 ký tự.");
        }
        repo.updateOrder(tenantId, orderId, status, note == null || note.isEmpty() ? null : note);
        if (!"CANCELED".equals(cur.status()) && "CANCELED".equals(status)) {
            adjustInventoryForOrder(tenantId, orderId, 1);
        }
        return orderDetail(tenantId, orderId);
    }

    private void adjustInventoryForOrder(UUID tenantId, UUID orderId, int sign) {
        for (Object[] row : repo.orderCatalogQuantities(tenantId, orderId)) {
            UUID catalogItemId = (UUID) row[0];
            int qty = ((Number) row[1]).intValue();
            if (qty <= 0) continue;
            catalog.findByIdForUpdate(tenantId, catalogItemId).ifPresent(item -> {
                if (!item.trackInventory() || item.stockQty() == null) return;
                int next = item.stockQty() + sign * qty;
                if (next < 0) {
                    throw new BusinessException(HttpStatus.CONFLICT, "INSUFFICIENT_STOCK",
                            "Không đủ tồn kho cho \"" + item.name() + "\" (còn " + item.stockQty()
                                    + ", cần " + qty + ").");
                }
                catalog.updateStock(tenantId, catalogItemId, next);
            });
        }
    }

    @Transactional
    public SendOrderEmailResponse guiEmailDonHang(UUID tenantId, Actor actor, UUID orderId) {
        scope.apply(tenantId);
        OrderDetail detail = orderDetail(tenantId, orderId);
        OrderDto order = detail.order();
        String email = repo.contactEmail(tenantId, order.contactId())
                .orElseThrow(() -> invalid("CONTACT_EMAIL_REQUIRED",
                        "Khách hàng chưa có email. Vui lòng cập nhật email trong Danh bạ trước khi gửi."));

        String tenCty = repo.tenantName(tenantId);
        List<EmailService.OrderItemSummary> emailItems = detail.items().stream()
                .map(i -> new EmailService.OrderItemSummary(
                        i.productName(), i.quantity(), i.unitPriceVnd(), i.lineTotalVnd()))
                .toList();

        emailService.guiXacNhanDonHang(
                email, order.contactName(), tenCty, order.orderCode(), order.title(),
                order.totalVnd(), emailItems);

        repo.markEmailSent(tenantId, orderId);
        repo.insertEmailActivity(
                tenantId, order.contactId(), order.dealId(),
                "Gửi email xác nhận đơn " + order.orderCode(),
                "Đã gửi email xác nhận đơn hàng " + order.orderCode() + " tới " + email + ".",
                actor.userId());

        return new SendOrderEmailResponse(order.orderCode(), email);
    }

    // ── phiếu hỗ trợ ────────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public PageResponse<TicketDto> listTickets(UUID tenantId, String status, UUID orderId, String q, int page, int size) {
        scope.apply(tenantId);
        int p = Math.max(0, page);
        int s = Math.min(Math.max(1, size), MAX_PAGE);
        return PageResponse.of(repo.searchTickets(tenantId, status, orderId, q, p, s), p, s,
                repo.countTickets(tenantId, status, orderId, q));
    }

    @Transactional
    public TicketDto createTicket(UUID tenantId, Actor actor, CreateTicketRequest req) {
        scope.apply(tenantId);
        if (req.subject() == null || req.subject().isBlank()) {
            throw invalid("SUBJECT_REQUIRED", "Nhập tiêu đề phiếu.");
        }
        if (req.subject().trim().length() > 200) {
            throw invalid("SUBJECT_TOO_LONG", "Tiêu đề tối đa 200 ký tự.");
        }
        String desc = req.description() == null ? null : req.description().trim();
        if (desc != null && desc.length() > 2000) {
            throw invalid("DESCRIPTION_TOO_LONG", "Mô tả tối đa 2000 ký tự.");
        }
        String type = req.ticketType() == null || req.ticketType().isBlank() ? "WARRANTY" : req.ticketType();
        String priority = req.priority() == null || req.priority().isBlank() ? "NORMAL" : req.priority();
        if (!TICKET_TYPES.contains(type)) {
            throw invalid("INVALID_TYPE", "Loại phiếu không hợp lệ.");
        }
        if (!PRIORITIES.contains(priority)) {
            throw invalid("INVALID_PRIORITY", "Mức ưu tiên không hợp lệ.");
        }
        UUID contactId = req.contactId();
        if (req.orderId() != null) {
            UUID tuDon = repo.contactOfOrder(tenantId, req.orderId())
                    .orElseThrow(() -> invalid("ORDER_NOT_FOUND", "Đơn hàng không tồn tại."));
            contactId = tuDon;
        }
        if (contactId == null || !repo.contactExists(tenantId, contactId)) {
            throw invalid("CONTACT_REQUIRED", "Chọn đơn hàng hoặc khách hàng cho phiếu.");
        }
        UUID assignee = req.assigneeUserId() != null ? req.assigneeUserId() : actor.userId();
        if (!assignee.equals(actor.userId()) && !actor.admin()) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "ADMIN_ONLY_ASSIGN",
                    "Chỉ quản trị viên được giao phiếu cho người khác.");
        }
        if (!repo.userActive(tenantId, assignee)) {
            throw invalid("ASSIGNEE_INVALID", "Người nhận phiếu không tồn tại hoặc đã bị vô hiệu hoá.");
        }
        UUID id = repo.insertTicket(tenantId, req.orderId(), contactId, maPhieu(), type, req.subject().trim(),
                desc == null || desc.isEmpty() ? null : desc, priority, assignee, req.dueAt(), "MANUAL",
                actor.userId());
        TicketDto created = repo.findTicket(tenantId, id).orElseThrow(AfterSaleService::notFound);
        if (!assignee.equals(actor.userId())) {
            realtimeHub.congViecDuocGiao(tenantId, "TICKET", id, created.subject(), assignee);
        }
        return created;
    }

    @Transactional
    public TicketDto updateTicket(UUID tenantId, Actor actor, UUID ticketId, UpdateTicketRequest req) {
        scope.apply(tenantId);
        TicketDto cur = repo.findTicket(tenantId, ticketId).orElseThrow(AfterSaleService::notFound);
        boolean laNguoiNhan = actor.userId().equals(cur.assigneeUserId());
        if (!actor.admin() && cur.assigneeUserId() != null && !laNguoiNhan) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "NOT_ASSIGNEE",
                    "Phiếu này do " + (cur.assigneeName() == null ? "người khác" : cur.assigneeName()) + " phụ trách.");
        }
        String status = req.status() == null || req.status().isBlank() ? cur.status() : req.status();
        String priority = req.priority() == null || req.priority().isBlank() ? cur.priority() : req.priority();
        if (!TICKET_STATUSES.contains(status)) {
            throw invalid("INVALID_STATUS", "Trạng thái phiếu không hợp lệ.");
        }
        if (!PRIORITIES.contains(priority)) {
            throw invalid("INVALID_PRIORITY", "Mức ưu tiên không hợp lệ.");
        }
        UUID assignee = cur.assigneeUserId();
        if (Boolean.TRUE.equals(req.clearAssignee())) {
            if (!actor.admin()) {
                throw new BusinessException(HttpStatus.FORBIDDEN, "ADMIN_ONLY_ASSIGN",
                        "Chỉ quản trị viên được gỡ người phụ trách.");
            }
            assignee = null;
        } else if (req.assigneeUserId() != null && !req.assigneeUserId().equals(cur.assigneeUserId())) {
            if (!actor.admin() && !req.assigneeUserId().equals(actor.userId())) {
                throw new BusinessException(HttpStatus.FORBIDDEN, "ADMIN_ONLY_ASSIGN",
                        "Chỉ quản trị viên được giao phiếu cho người khác.");
            }
            if (!repo.userActive(tenantId, req.assigneeUserId())) {
                throw invalid("ASSIGNEE_INVALID", "Người nhận phiếu không tồn tại hoặc đã bị vô hiệu hoá.");
            }
            assignee = req.assigneeUserId();
        }
        if (assignee == null && !actor.admin()) {
            assignee = actor.userId();      // sửa phiếu chưa ai nhận = tự nhận
        }
        repo.updateTicket(tenantId, ticketId, status, priority, assignee);
        if (assignee != null && !assignee.equals(cur.assigneeUserId()) && !assignee.equals(actor.userId())) {
            realtimeHub.congViecDuocGiao(tenantId, "TICKET", ticketId, cur.subject(), assignee);
        }
        return repo.findTicket(tenantId, ticketId).orElseThrow(AfterSaleService::notFound);
    }

    // ── nội bộ ──────────────────────────────────────────────────────────────────

    private static String maPhieu() {
        return "PH" + LocalDate.now(VN).format(DateTimeFormatter.BASIC_ISO_DATE) + "-" + ngauNhien(4);
    }

    private static String ngauNhien(int n) {
        StringBuilder sb = new StringBuilder(n);
        for (int i = 0; i < n; i++) {
            sb.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        }
        return sb.toString();
    }

    private static BusinessException invalid(String code, String msg) {
        return new BusinessException(HttpStatus.UNPROCESSABLE_ENTITY, code, msg);
    }

    private static BusinessException notFound() {
        return new BusinessException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy bản ghi yêu cầu.");
    }
}
