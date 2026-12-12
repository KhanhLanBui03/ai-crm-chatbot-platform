package com.thesis.crm.engagement.widget;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.thesis.crm.client.AiInteractionClient;
import com.thesis.crm.client.AiServiceErrors;
import com.thesis.crm.client.AiServiceException;
import com.thesis.crm.sales.catalog.CatalogDtos.CatalogItemDto;
import com.thesis.crm.sales.catalog.CatalogRepository;
import com.thesis.crm.common.audit.AuditLogWriter;
import com.thesis.crm.common.exception.AppException;
import com.thesis.crm.common.exception.BusinessException;
import com.thesis.crm.engagement.assignment.AssignmentService;
import com.thesis.crm.engagement.widget.AiChatClient.AiReply;
import com.thesis.crm.engagement.widget.AiChatClient.Turn;
import com.thesis.crm.engagement.util.ContactNormalizer;
import com.thesis.crm.engagement.widget.WidgetDtos.ContactInfoRequest;
import com.thesis.crm.engagement.widget.WidgetDtos.ContactInfoResponse;
import com.thesis.crm.engagement.widget.WidgetDtos.Appearance;
import com.thesis.crm.engagement.widget.WidgetDtos.CitationDto;
import com.thesis.crm.engagement.widget.WidgetDtos.FeedbackRequest;
import com.thesis.crm.engagement.widget.WidgetDtos.FeedbackResponse;
import com.thesis.crm.engagement.realtime.RealtimeInboxPublisher;
import com.thesis.crm.engagement.widget.WidgetDtos.MessageDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.thesis.crm.engagement.widget.WidgetDtos.SessionResponse;
import com.thesis.crm.engagement.widget.WidgetDtos.TurnResponse;
import com.thesis.crm.engagement.widget.WidgetRepository.ChannelRow;
import com.thesis.crm.engagement.widget.WidgetRepository.ConversationRow;
import com.thesis.crm.engagement.widget.WidgetRepository.IdentityRow;
import com.thesis.crm.engagement.widget.WidgetRepository.MessageRow;
import com.thesis.crm.engagement.widget.WidgetRepository.QuotaRow;
import com.thesis.crm.engagement.widget.WidgetRepository.TenantState;
import com.thesis.crm.engagement.widget.WidgetTokenService.WidgetSession;
import com.thesis.crm.security.TenantTransactionScope;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * UC009 bước 10–11 và UC010 — khách vãng lai chat qua widget.
 *
 * <p><b>Tenant</b> luôn lấy từ khoá công khai (đã tra ở CSDL) hoặc từ token do chính máy chủ ký,
 * không bao giờ từ thứ trình duyệt tự khai (luật 1). Mỗi transaction đặt {@code app.tenant_id}
 * trước truy vấn đầu tiên (luật 3).
 *
 * <p><b>Gọi AI nằm NGOÀI transaction</b>: một lượt AI mất vài giây; giữ kết nối CSDL và khoá dòng
 * suốt thời gian đó thì vài chục khách chat cùng lúc là cạn pool. Vì vậy một lượt gửi tin chia
 * hai transaction: (1) lưu tin khách và quyết định có gọi AI không, (2) lưu kết quả AI.
 */
@Service
public class WidgetService {

    static final int MAX_CONTENT = 1000;
    static final Duration NEW_CONVERSATION_AFTER = Duration.ofHours(24);
    private static final int HISTORY_FOR_AI = 10;
    private static final int HISTORY_FOR_WIDGET = 50;
    private static final Set<String> CLOSED = Set.of("RESOLVED", "CLOSED");
    private static final Set<String> WITH_AGENT = Set.of("PENDING_AGENT", "AGENT_HANDLING");

    static final String HANDOFF_TEXT = "Cảm ơn bạn! Nhân viên sẽ liên hệ với bạn trong thời gian sớm nhất.";
    /** UC014 b8 — đã có người đang trực nhận ngay. */
    static final String ASSIGNED_TEXT = "Đã có nhân viên tiếp nhận, bạn chờ trong giây lát nhé.";

    private static final Logger log = LoggerFactory.getLogger(WidgetService.class);

    private final WidgetRepository repo;
    private final WidgetTokenService tokens;
    private final WidgetRateLimiter limiter;
    private final AiChatClient ai;
    private final TenantTransactionScope scope;
    private final AuditLogWriter audit;
    private final TransactionTemplate tx;
    private final ObjectMapper json;
    private final AssignmentService assignment;
    private final AiInteractionClient danhGia;
    private final RealtimeInboxPublisher realtime;
    private final CatalogRepository catalog;

    public WidgetService(WidgetRepository repo, WidgetTokenService tokens, WidgetRateLimiter limiter,
                         AiChatClient ai, TenantTransactionScope scope, AuditLogWriter audit,
                         TransactionTemplate tx, ObjectMapper json, AssignmentService assignment,
                         AiInteractionClient danhGia, RealtimeInboxPublisher realtime,
                         CatalogRepository catalog) {
        this.repo = repo;
        this.tokens = tokens;
        this.limiter = limiter;
        this.ai = ai;
        this.scope = scope;
        this.audit = audit;
        this.tx = tx;
        this.json = json;
        this.assignment = assignment;
        this.danhGia = danhGia;
        this.realtime = realtime;
        this.catalog = catalog;
    }

    // ── Mở phiên (UC009 bước 10–11) ─────────────────────────────────────────────

    public SessionResponse startSession(String widgetKey, String origin, String oldToken, String clientIp) {
        limiter.checkSession(clientIp);
        ChannelRow ch = repo.resolveKey(widgetKey.trim())
                .orElseThrow(() -> new AppException("Không tìm thấy widget.", HttpStatus.NOT_FOUND));
        JsonNode config = readJson(ch.configJson());

        SessionResponse res = tx.execute(st -> {
            scope.apply(ch.tenantId());
            if (!WidgetOriginPolicy.allowed(origin, domains(config))) {
                // 10.2 — ghi nhận nỗ lực truy cập. Trả null rồi ném NGOÀI transaction: ném trong này
                // thì dòng kiểm toán rollback theo.
                audit.recordSystemAction(ch.tenantId(), "WIDGET_ORIGIN_REJECTED", "CHANNEL", ch.channelId(),
                        "WARNING", Map.of("origin", WidgetOriginPolicy.hostOf(origin).orElse("(không có)")));
                return null;
            }
            if (!serviceLive(ch)) {
                return new SessionResponse("SUSPENDED", null, null, null, List.of(), false);
            }
            UUID visitorId = tokens.parse(oldToken)
                    .filter(s -> s.tenantId().equals(ch.tenantId()) && s.channelId().equals(ch.channelId()))
                    .map(WidgetSession::visitorId)
                    .orElseGet(UUID::randomUUID);
            WidgetSession session = new WidgetSession(ch.tenantId(), ch.channelId(), visitorId);

            Optional<ConversationRow> conv =
                    repo.latestConversationOfVisitor(ch.tenantId(), ch.channelId(), visitorId.toString());
            List<MessageDto> history = conv
                    .map(c -> repo.messages(ch.tenantId(), c.id(), null, HISTORY_FOR_WIDGET).stream()
                            .map(this::toDto).toList())
                    .orElse(List.of());
            String tenTenant = repo.tenantState(ch.tenantId()).map(TenantState::name).orElse(null);
            return new SessionResponse("ACTIVE", tokens.issue(session), appearance(config, tenTenant),
                    conv.map(ConversationRow::status).orElse(null), history,
                    repo.visitorShared(ch.tenantId(), ch.channelId(), visitorId.toString()));
        });
        if (res == null) {
            throw new AppException("Tên miền này chưa được phép nhúng widget.", HttpStatus.FORBIDDEN);
        }
        return res;
    }

    // ── Gửi tin (UC010) ─────────────────────────────────────────────────────────

    private enum Next { NONE, CALL_AI }

    private record Accepted(UUID conversationId, Next next, List<MessageDto> messages,
                            List<Turn> history, String hoursNote, String catalogContext) {}

    public TurnResponse sendMessage(String token, String origin, String rawContent, String traceId) {
        WidgetSession s = tokens.require(token);
        limiter.checkMessage(s.visitorId().toString());
        String content = rawContent == null ? "" : rawContent.strip();
        if (content.isEmpty()) {
            throw new AppException("Tin nhắn không được để trống.", HttpStatus.UNPROCESSABLE_ENTITY);
        }
        if (content.length() > MAX_CONTENT) {
            throw new AppException("Tin nhắn tối đa 1.000 ký tự — bạn chia thành vài tin ngắn hơn nhé.",
                    HttpStatus.UNPROCESSABLE_ENTITY);
        }

        // (1) Lưu tin khách, quyết định đường đi
        Accepted acc = tx.execute(st -> {
            scope.apply(s.tenantId());
            BusinessHours hours = requireAccess(s, origin);
            IdentityRow identity = identityOf(s);

            Optional<ConversationRow> last = repo.latestConversation(s.tenantId(), identity.id());
            boolean isNew = last.isEmpty() || CLOSED.contains(last.get().status())
                    || last.get().lastActivityAt().isBefore(Instant.now().minus(NEW_CONVERSATION_AFTER));

            boolean quotaExceeded = false;
            UUID conversationId;
            String status;
            if (isNew) {
                Optional<QuotaRow> quota = repo.lockConversationQuota(s.tenantId());
                // Phòng vệ lớp hai: không đọc được dòng hạn mức thì coi như hết, đừng đếm thiếu. Doanh
                // nghiệp KHÔNG còn thuê bao sống đã bị chặn từ usable() (403) nên thường không tới đây;
                // nhánh này chỉ còn khả năng "thuê bao sống nhưng thiếu dòng usage_records".
                if (quota.isEmpty() || quota.get().used() >= quota.get().quota()) {
                    quotaExceeded = true;           // 6.1 — vẫn lưu, nhưng không gọi AI
                } else {
                    repo.incrementUsage(s.tenantId(), quota.get().id());
                }
                conversationId = repo.insertConversation(s.tenantId(), s.channelId(), identity.id(),
                        identity.contactId(), subjectOf(content));
                status = "BOT_HANDLING";
            } else {
                conversationId = last.get().id();
                status = last.get().status();
            }

            List<Turn> history = isNew ? List.of() : historyForAi(s.tenantId(), conversationId);
            List<MessageDto> out = new ArrayList<>();
            out.add(toDto(repo.insertMessage(s.tenantId(), conversationId, "CUSTOMER", "INBOUND", content, "{}")));
            repo.touch(s.tenantId(), identity.id(), identity.contactId());

            String hoursNote = hours.isOpenNow() ? "" : outsideHoursNote(hours);
            if (WITH_AGENT.contains(status)) {
                return new Accepted(conversationId, Next.NONE, out, history, hoursNote, "");   // 6.3–6.4
            }
            // UC006 4.2 — hết hội thoại (chỉ xét lúc mở hội thoại mới) HOẶC hết token AI (xét mọi lượt): tin của
            // khách đã lưu ở trên, chỉ ngừng phần trả lời tự động và đưa cho nhân viên.
            if (quotaExceeded || repo.aiTokenExhausted(s.tenantId())) {
                handoffWithNotice(s.tenantId(), conversationId, "QUOTA_EXCEEDED", "SYSTEM", hoursNote, out);
                return new Accepted(conversationId, Next.NONE, out, history, hoursNote, "");
            }
            return new Accepted(conversationId, Next.CALL_AI, out, history, hoursNote,
                    catalogSummary(s.tenantId()));
        });

        // Khách vừa gửi tin → hộp thư nhân viên sáng lên ngay (CONVERSATION_UPDATED toàn tenant) và nếu
        // ai đang mở hội thoại thì thấy tin (MESSAGE_CREATED). Phát NGOÀI transaction, sau khi đã commit.
        phatRealtime(s.tenantId(), acc.conversationId(), acc.messages(), 0);

        if (acc.next() == Next.NONE) {
            return new TurnResponse(currentStatus(s, acc.conversationId()), acc.messages());
        }

        // Ngoài transaction — xem chú thích lớp
        Optional<AiReply> reply = ai.chat(s.tenantId(), acc.conversationId(), content, acc.history(),
                traceId, acc.catalogContext());

        // (2) Lưu kết quả AI
        List<MessageDto> out = new ArrayList<>(acc.messages());
        String[] lyDoChuyenGiao = {null};   // đặt trong lambda khi AI chuyển giao — phát HANDOFF_REQUESTED sau commit
        tx.executeWithoutResult(st -> {
            scope.apply(s.tenantId());
            // Trong vài giây chờ AI, nhân viên có thể đã nhận hội thoại (UC015) hoặc đã đóng nó.
            // Câu AI về muộn không được chen vào cuộc trò chuyện người đang giữ (UC010 6.3).
            String now = repo.lockConversationStatus(s.tenantId(), acc.conversationId()).orElse("");
            if (!"BOT_HANDLING".equals(now)) {
                return;
            }
            if (reply.isEmpty()) {
                handoffWithNotice(s.tenantId(), acc.conversationId(), "LLM_ERROR", "SYSTEM", acc.hoursNote(), out);
                return;
            }
            AiReply r = reply.get();
            if (!r.answer().isBlank()) {
                // ai_interaction_id vào CỘT (không vào metadata): khoá để đánh giá UC027 gắn đúng lượt
                out.add(toDto(repo.insertMessage(s.tenantId(), acc.conversationId(), "BOT", "OUTBOUND",
                        r.answer(), botMetadata(r), r.interactionId())));
            }
            if (r.handoff()) {
                // ai-service chỉ báo chuyển giao ở nhánh HANDOFF (khách xin gặp người / khiếu nại) và
                // TOOL_CALL (thao tác cần nhân viên, MCP đã hoãn) — đều là khách CHỦ ĐỘNG cần người;
                // độ tin cậy thấp thì AI hỏi lại chứ không chuyển giao (router.py BRANCH_TO_ROUTE).
                String reason = r.refused() ? "NO_GROUNDING" : "CUSTOMER_REQUEST";
                lyDoChuyenGiao[0] = reason;
                if (r.answer().isBlank()) {
                    handoffWithNotice(s.tenantId(), acc.conversationId(), reason, "AI_AGENT", acc.hoursNote(), out);
                } else {
                    // AI đã tự nói câu chuyển giao — chỉ thêm tin hệ thống khi cần báo khung giờ (7.2)
                    handoffWithNoticeText(s.tenantId(), acc.conversationId(), reason, "AI_AGENT",
                            acc.hoursNote().strip(), out);
                }
            } else if (r.answer().isBlank()) {
                handoffWithNotice(s.tenantId(), acc.conversationId(), "LLM_ERROR", "SYSTEM", acc.hoursNote(), out);
            }
        });

        // Câu trả lời AI (và tin hệ thống nếu có) → đẩy xuống nhân viên đang xem; cập nhật dòng hội thoại.
        phatRealtime(s.tenantId(), acc.conversationId(), out, acc.messages().size());
        if (lyDoChuyenGiao[0] != null) {
            try {
                realtime.phatChuyenGiao(s.tenantId(), acc.conversationId(), lyDoChuyenGiao[0]);
            } catch (RuntimeException e) {
                log.debug("Phat HANDOFF_REQUESTED that bai (bo qua): {}", e.toString());
            }
        }
        return new TurnResponse(currentStatus(s, acc.conversationId()), out);
    }

    /**
     * Phát khung realtime cho các tin mới (từ chỉ số {@code tu}) và một lần cập nhật dòng hội thoại.
     * Best-effort: một lỗi đẩy khung KHÔNG được làm hỏng lượt gửi của khách — khách đã lưu tin rồi.
     */
    private void phatRealtime(UUID tenantId, UUID convId, List<MessageDto> tins, int tu) {
        try {
            for (int i = tu; i < tins.size(); i++) {
                realtime.phatTinNhanMoi(tenantId, convId, tins.get(i).id());
            }
            realtime.phatHoiThoaiDoi(tenantId, convId);
        } catch (RuntimeException e) {
            log.debug("Phat realtime that bai (bo qua): {}", e.toString());
        }
    }

    // ── Nút "Gặp nhân viên" ─────────────────────────────────────────────────────

    public TurnResponse requestAgent(String token, String origin) {
        WidgetSession s = tokens.require(token);
        limiter.checkMessage(s.visitorId().toString());
        UUID[] convRef = {null};
        boolean[] daChuyen = {false};
        TurnResponse resp = tx.execute(st -> {
            scope.apply(s.tenantId());
            BusinessHours hours = requireAccess(s, origin);
            ConversationRow conv = repo.latestConversationOfVisitor(s.tenantId(), s.channelId(), s.visitorId().toString())
                    .filter(c -> !CLOSED.contains(c.status()))
                    .orElseThrow(() -> new AppException(
                            "Bạn gửi một tin nhắn trước để nhân viên biết bạn cần hỗ trợ gì nhé.",
                            HttpStatus.CONFLICT));
            convRef[0] = conv.id();
            List<MessageDto> out = new ArrayList<>();
            if ("BOT_HANDLING".equals(conv.status())) {
                // Khách tự bấm nút — hệ thống ghi nhận, không phải AI quyết
                handoffWithNotice(s.tenantId(), conv.id(), "CUSTOMER_REQUEST", "SYSTEM",
                        hours.isOpenNow() ? "" : outsideHoursNote(hours), out);
                daChuyen[0] = true;
            }
            return new TurnResponse(currentStatus(s, conv.id()), out);
        });

        // Khách chủ động xin gặp người → chuông nhân viên kêu (HANDOFF_REQUESTED) + cập nhật hộp thư.
        if (daChuyen[0]) {
            phatRealtime(s.tenantId(), convRef[0], resp.messages(), 0);
            try {
                realtime.phatChuyenGiao(s.tenantId(), convRef[0], "CUSTOMER_REQUEST");
            } catch (RuntimeException e) {
                log.debug("Phat HANDOFF_REQUESTED that bai (bo qua): {}", e.toString());
            }
        }
        return resp;
    }

    // ── Khách để lại thông tin (bổ sung UC010) ──────────────────────────────────

    /**
     * Khách tự điền tên / SĐT / email kèm đồng ý lưu dữ liệu. Cập nhật hồ sơ "Khách web #…" của chính
     * khách này (tạo nếu chưa nhắn tin nào), chèn một tin hệ thống vào hội thoại đang mở để nhân viên thấy
     * ngay trong Hộp thư. Trùng SĐT/email với khách khác: KHÔNG tự gộp — ai cũng gõ được số người khác;
     * trang hồ sơ khách hiện cảnh báo để nhân viên bấm Hợp nhất (UC016).
     */
    public ContactInfoResponse shareContactInfo(String token, String origin, ContactInfoRequest req) {
        WidgetSession s = tokens.require(token);
        limiter.checkMessage(s.visitorId().toString());
        if (req == null || !Boolean.TRUE.equals(req.consent())) {
            throw new AppException("Bạn cần đồng ý cho cửa hàng lưu thông tin để gửi.", HttpStatus.UNPROCESSABLE_ENTITY);
        }
        String name = req.fullName() == null || req.fullName().isBlank() ? null : req.fullName().strip();
        if (name != null && name.codePointCount(0, name.length()) > 200) {
            throw new AppException("Tên tối đa 200 ký tự.", HttpStatus.UNPROCESSABLE_ENTITY);
        }
        String phone;
        try {
            phone = ContactNormalizer.normalizePhone(req.phone());
        } catch (IllegalArgumentException e) {
            throw new AppException("Số điện thoại chưa đúng — ví dụ 0912345678.", HttpStatus.UNPROCESSABLE_ENTITY);
        }
        String email = ContactNormalizer.normalizeEmail(req.email());
        if (email != null && (email.length() > 255 || !email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$"))) {
            throw new AppException("Email chưa đúng định dạng.", HttpStatus.UNPROCESSABLE_ENTITY);
        }
        if (phone == null && email == null) {
            throw new AppException("Để lại số điện thoại hoặc email để nhân viên liên hệ lại nhé.",
                    HttpStatus.UNPROCESSABLE_ENTITY);
        }
        return tx.execute(st -> {
            scope.apply(s.tenantId());
            requireAccess(s, origin);
            IdentityRow id = identityOf(s);
            List<String> fields = repo.applyVisitorInfo(s.tenantId(), id.contactId(), name, phone, email);
            // Nhật ký: chỉ ghi SỰ KIỆN đồng ý và TÊN trường đã điền — không chép tên/SĐT (NĐ 13)
            audit.recordSystemAction(s.tenantId(), "CONTACT_CONSENT_GRANTED", "CONTACT", id.contactId(), "INFO",
                    Map.of("source", "WIDGET", "fields", fields));
            List<MessageDto> out = new ArrayList<>();
            Optional<ConversationRow> conv =
                    repo.latestConversationOfVisitor(s.tenantId(), s.channelId(), s.visitorId().toString())
                            .filter(c -> !CLOSED.contains(c.status()));
            conv.ifPresent(c -> {
                String lienHe = String.join(" · ", java.util.stream.Stream.of(name, phone, email)
                        .filter(java.util.Objects::nonNull).toList());
                out.add(toDto(repo.insertMessage(s.tenantId(), c.id(), "SYSTEM", "INBOUND",
                        "Đã ghi nhận thông tin liên hệ: " + lienHe, "{}")));
            });
            return new ContactInfoResponse(true, conv.map(ConversationRow::status).orElse(null), out);
        });
    }

    // ── Khách đánh giá câu trả lời (UC027 bước 1–5) ─────────────────────────────

    private static final Set<String> LY_DO_CHE = Set.of("WRONG_INFO", "IRRELEVANT", "INCOMPLETE", "BAD_TONE");
    private static final int MAX_NHAN_XET = 1000;

    /**
     * Khách 👍/👎 một tin BOT. Ba điều kiện kiểm trong transaction dưới RLS: tin thuộc hội thoại của CHÍNH
     * khách giữ token (không phải mọi khách của kênh), là tin BOT, có {@code ai_interaction_id}. Sai một
     * trong ba thì 404 như tin không tồn tại. Gọi ai-service NGOÀI transaction, với
     * {@code rater_type = CUSTOMER} — loại người đánh giá do máy chủ đặt, không nhận từ trình duyệt.
     *
     * <p>Bấm lại thì ai-service cập nhật dòng cũ (luồng phụ 2.1): đổi ý từ 👍 sang 👎 không sinh dòng thứ hai.
     */
    public FeedbackResponse rate(String token, String origin, UUID messageId, FeedbackRequest req) {
        WidgetSession s = tokens.require(token);
        limiter.checkMessage(s.visitorId().toString());
        String rating = req == null ? null : req.rating();
        if (!"POSITIVE".equals(rating) && !"NEGATIVE".equals(rating)) {
            throw new AppException("Đánh giá chỉ nhận Hữu ích hoặc Chưa ổn.", HttpStatus.UNPROCESSABLE_ENTITY);
        }
        boolean khen = "POSITIVE".equals(rating);
        String lyDo = khen || req.reasonCode() == null || req.reasonCode().isBlank() ? null : req.reasonCode();
        if (!khen && lyDo == null) {
            throw new BusinessException(HttpStatus.UNPROCESSABLE_ENTITY, "REASON_REQUIRED",
                    "Bạn chọn giúp một lý do để cửa hàng cải thiện nhé.");
        }
        if (lyDo != null && !LY_DO_CHE.contains(lyDo)) {
            throw new AppException("Lý do đánh giá không hợp lệ.", HttpStatus.UNPROCESSABLE_ENTITY);
        }
        String nhanXet = req.comment() == null || req.comment().isBlank() ? null : req.comment().strip();
        if (nhanXet != null && nhanXet.codePointCount(0, nhanXet.length()) > MAX_NHAN_XET) {
            throw new AppException("Nhận xét tối đa 1.000 ký tự.", HttpStatus.UNPROCESSABLE_ENTITY);
        }

        UUID luot = tx.execute(st -> {
            scope.apply(s.tenantId());
            requireAccess(s, origin);
            return repo.messageOfVisitor(s.tenantId(), s.channelId(), s.visitorId().toString(), messageId)
                    .filter(m -> "BOT".equals(m.senderType()))
                    .map(MessageRow::aiInteractionId)
                    .orElse(null);
        });
        if (luot == null) {
            throw new AppException("Không tìm thấy câu trả lời để đánh giá.", HttpStatus.NOT_FOUND);
        }
        try {
            danhGia.feedback(s.tenantId(), luot, new AiInteractionClient.FeedbackRequest(
                    khen ? 1 : -1, lyDo, "CUSTOMER", null, nhanXet, null));
        } catch (AiServiceException ex) {
            throw AiServiceErrors.dich(ex);
        }
        return new FeedbackResponse("Cảm ơn bạn đã đánh giá.");
    }

    // ── Hỏi tin mới (nhân viên trả lời, UC013) ──────────────────────────────────

    public TurnResponse poll(String token, String origin, Instant after) {
        WidgetSession s = tokens.require(token);
        return tx.execute(st -> {
            scope.apply(s.tenantId());
            requireAccess(s, origin);
            return repo.latestConversationOfVisitor(s.tenantId(), s.channelId(), s.visitorId().toString())
                    .map(c -> new TurnResponse(c.status(),
                            repo.messages(s.tenantId(), c.id(), after, HISTORY_FOR_WIDGET).stream()
                                    .map(this::toDto).toList()))
                    .orElse(new TurnResponse(null, List.of()));
        });
    }

    // ── nội bộ ──────────────────────────────────────────────────────────────────

    /**
     * Kiểm lại mỗi request, không chỉ lúc mở phiên: token sống 30 ngày, trong lúc đó quản trị viên
     * có thể gỡ tên miền, tắt kênh, hoặc doanh nghiệp bị khoá.
     */
    private BusinessHours requireAccess(WidgetSession s, String origin) {
        ChannelRow ch = repo.channel(s.tenantId(), s.channelId())
                .orElseThrow(() -> new AppException("Widget không còn tồn tại.", HttpStatus.FORBIDDEN));
        if (!WidgetOriginPolicy.allowed(origin, domains(readJson(ch.configJson())))) {
            throw new AppException("Tên miền này chưa được phép nhúng widget.", HttpStatus.FORBIDDEN);
        }
        if (!serviceLive(ch)) {
            throw new AppException("Dịch vụ trò chuyện đang tạm ngừng.", HttpStatus.FORBIDDEN);
        }
        TenantState t = repo.tenantState(s.tenantId()).orElseThrow();
        return new BusinessHours(readJson(t.businessHoursJson()), t.timezone());
    }

    private boolean serviceLive(ChannelRow ch) {
        if (!"ACTIVE".equals(ch.status())) {
            return false;
        }
        return repo.tenantState(ch.tenantId())
                .map(t -> !"SUSPENDED".equals(t.status()) && !"EXPIRED".equals(t.status()) && t.hasLiveSubscription())
                .orElse(false);
    }

    /** Danh tính kênh + hồ sơ khách tên tạm, tạo ở tin ĐẦU TIÊN (không tạo khi chỉ mở widget). */
    private IdentityRow identityOf(WidgetSession s) {
        String ext = s.visitorId().toString();
        Optional<IdentityRow> found = repo.lockIdentity(s.tenantId(), s.channelId(), ext);
        if (found.isEmpty()) {
            repo.insertIdentityIfAbsent(s.tenantId(), s.channelId(), ext, visitorName(s.visitorId()));
            found = repo.lockIdentity(s.tenantId(), s.channelId(), ext);
        }
        IdentityRow id = found.orElseThrow();
        if (id.contactId() == null) {
            UUID contactId = repo.insertVisitorContact(s.tenantId(), visitorName(s.visitorId()));
            repo.linkIdentityContact(s.tenantId(), id.id(), contactId);
            id = new IdentityRow(id.id(), contactId);
        }
        return id;
    }

    static String visitorName(UUID visitorId) {
        return "Khách web #" + visitorId.toString().substring(0, 4).toUpperCase(Locale.ROOT);
    }

    private void handoffWithNotice(UUID tenantId, UUID conversationId, String reason, String triggeredBy,
                                   String hoursNote, List<MessageDto> out) {
        handoffWithNoticeText(tenantId, conversationId, reason, triggeredBy, HANDOFF_TEXT + hoursNote, out);
    }

    /**
     * Chuyển cho nhân viên (UC014 b3–b8): ghi sự kiện chuyển giao, tự giao người đang trực theo chế độ của
     * doanh nghiệp. Có người nhận ngay thì báo khách "đã có nhân viên tiếp nhận"; vào hàng chờ thì dùng
     * {@code notice} (kèm khung giờ nếu ngoài giờ — 6.2). {@code notice} rỗng và không ai nhận → không thêm tin.
     */
    private void handoffWithNoticeText(UUID tenantId, UUID conversationId, String reason, String triggeredBy,
                                       String notice, List<MessageDto> out) {
        if (!repo.handoff(tenantId, conversationId, reason)) {
            return;
        }
        assignment.recordHandoff(tenantId, conversationId, "BOT_TO_AGENT", reason, triggeredBy, null);
        String text = assignment.autoAssign(tenantId, conversationId, null).isPresent() ? ASSIGNED_TEXT : notice;
        if (!text.isEmpty()) {
            out.add(toDto(repo.insertMessage(tenantId, conversationId, "SYSTEM", "OUTBOUND", text, "{}")));
        }
    }

    private static String outsideHoursNote(BusinessHours hours) {
        String d = hours.describe();
        return d.isEmpty() ? "" : " Hiện đã ngoài giờ làm việc; nhân viên phản hồi trong khung giờ: " + d + ".";
    }

    private List<Turn> historyForAi(UUID tenantId, UUID conversationId) {
        List<Turn> turns = new ArrayList<>();
        for (MessageRow m : repo.messages(tenantId, conversationId, null, HISTORY_FOR_AI)) {
            switch (m.senderType()) {
                case "CUSTOMER" -> turns.add(new Turn("user", m.content()));
                case "BOT", "AGENT" -> turns.add(new Turn("assistant", m.content()));
                default -> { }
            }
        }
        return turns;
    }

    private String currentStatus(WidgetSession s, UUID conversationId) {
        return tx.execute(st -> {
            scope.apply(s.tenantId());
            return repo.latestConversationOfVisitor(s.tenantId(), s.channelId(), s.visitorId().toString())
                    .filter(c -> c.id().equals(conversationId))
                    .map(ConversationRow::status).orElse(null);
        });
    }

    private static String subjectOf(String content) {
        return content.length() <= 200 ? content : content.substring(0, 199) + "…";
    }

    private String botMetadata(AiReply r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("route", r.route());
        m.put("refused", r.refused());
        // UC025 — lý do từ chối; UC023 8.2 — "trả lời tạm". Hộp thư và widget đọc lại từ đây.
        m.put("refusalReason", r.refusalReason());
        m.put("degraded", r.degraded());
        m.put("citations", r.citations().stream().map(c -> {
            Map<String, Object> x = new LinkedHashMap<>();
            x.put("chunkId", c.chunkId());
            x.put("documentId", c.documentId());
            x.put("title", c.title());
            x.put("snippet", c.snippet());
            return x;
        }).toList());
        try {
            return json.writeValueAsString(m);
        } catch (JsonProcessingException e) {
            return "{}";
        }
    }

    private MessageDto toDto(MessageRow m) {
        JsonNode meta = readJson(m.metadataJson());
        List<CitationDto> citations = new ArrayList<>();
        for (JsonNode c : meta.path("citations")) {
            citations.add(new CitationDto(c.path("documentId").asText(null), c.path("title").asText(null),
                    c.path("snippet").asText(null)));
        }
        boolean rateable = "BOT".equals(m.senderType()) && m.aiInteractionId() != null;
        return new MessageDto(m.id(), m.senderType(), m.content(), citations, m.sentAt(), rateable,
                meta.path("degraded").asBoolean(false));
    }

    private static Appearance appearance(JsonNode c, String tenantName) {
        String ten = text(c, "displayName");
        return new Appearance(text(c, "primaryColor"), c.path("position").asText("BOTTOM_RIGHT"),
                text(c, "greetingMessage"), text(c, "avatarUrl"), ten != null ? ten : tenantName);
    }

    private static String text(JsonNode c, String field) {
        return c.hasNonNull(field) ? c.get(field).asText() : null;
    }

    private static List<String> domains(JsonNode config) {
        List<String> out = new ArrayList<>();
        config.path("allowedDomains").forEach(d -> out.add(d.asText()));
        return out;
    }

    private String catalogSummary(UUID tenantId) {
        List<CatalogItemDto> items = catalog.search(tenantId, null, null, "ACTIVE", 0, 25);
        if (items.isEmpty()) {
            return "";
        }
        StringBuilder sb = new StringBuilder();
        for (CatalogItemDto item : items) {
            sb.append("- ").append(item.name());
            if (item.sku() != null && !item.sku().isBlank()) {
                sb.append(" (SKU: ").append(item.sku()).append(")");
            }
            sb.append(": ").append(String.format("%,d", item.unitPriceVnd())).append(" ₫/").append(item.unit());
            if ("SERVICE".equals(item.itemType())) {
                sb.append(" [Dịch vụ]");
            } else if (item.trackInventory() && item.stockQty() != null) {
                sb.append(item.stockQty() > 0 ? " [Còn " + item.stockQty() + "]" : " [HẾT HÀNG]");
            }
            sb.append('\n');
        }
        return sb.toString().trim();
    }

    private JsonNode readJson(String raw) {
        try {
            return raw == null ? json.createObjectNode() : json.readTree(raw);
        } catch (JsonProcessingException e) {
            return json.createObjectNode();
        }
    }
}
