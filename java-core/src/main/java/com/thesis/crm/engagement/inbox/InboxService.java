package com.thesis.crm.engagement.inbox;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.thesis.crm.common.audit.AuditLogWriter;
import com.thesis.crm.common.exception.AppException;
import com.thesis.crm.common.exception.BusinessException;
import com.thesis.crm.common.response.PageResponse;
import com.thesis.crm.engagement.assignment.AssignmentRepository.Assignee;
import com.thesis.crm.engagement.assignment.AssignmentRepository.HandoffEventRow;
import com.thesis.crm.engagement.assignment.AssignmentRepository.QueueStatus;
import com.thesis.crm.engagement.assignment.AssignmentService;
import com.thesis.crm.engagement.dto.response.ContactDtos.ContactDto;
import com.thesis.crm.engagement.dto.response.ContactDtos.TagDto;
import com.thesis.crm.engagement.inbox.InboxDtos.CitationDto;
import com.thesis.crm.engagement.inbox.InboxDtos.ConversationContext;
import com.thesis.crm.engagement.inbox.InboxDtos.ConversationDetail;
import com.thesis.crm.engagement.inbox.InboxDtos.ConversationSummary;
import com.thesis.crm.engagement.inbox.InboxDtos.HandoffEvent;
import com.thesis.crm.engagement.inbox.InboxDtos.MessageDto;
import com.thesis.crm.engagement.inbox.InboxDtos.MessagePage;
import com.thesis.crm.engagement.inbox.InboxRepository.ConvRow;
import com.thesis.crm.engagement.inbox.InboxRepository.Filter;
import com.thesis.crm.engagement.inbox.InboxRepository.MsgRow;
import com.thesis.crm.engagement.repository.ContactQueryRepository;
import com.thesis.crm.platform.service.AiInteractionService;
import com.thesis.crm.platform.service.OutboxService;
import com.thesis.crm.sales.lead.LeadDtos.ScoreDto;
import com.thesis.crm.sales.lead.LeadRepository;
import com.thesis.crm.sales.lead.LeadRepository.LeadRow;
import com.thesis.crm.sales.lead.LeadRepository.ScoreRow;
import com.thesis.crm.sales.lead.LeadScoringService;
import com.thesis.crm.security.TenantTransactionScope;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * UC012 (hộp thư hợp nhất) + UC013 (nhân viên trả lời), kèm các thao tác khép vòng của UC014/UC015.
 *
 * <p>Quy tắc quyền đã chốt: mọi nhân viên XEM mọi hội thoại của doanh nghiệp; GỬI tin vào hội thoại
 * chưa ai nhận là tự nhận; hội thoại đã có người giữ thì chỉ người đó hoặc quản trị viên được gửi,
 * đóng, trả lại AI; giao cho người khác chỉ quản trị viên làm được.
 */
@Service
public class InboxService {

    /** Người đang thao tác — lấy từ JWT ở controller. */
    public record Actor(UUID userId, boolean admin) {}

    static final int MAX_CONTENT = 4000;
    static final int DEFAULT_MESSAGES = 30;
    static final String CLOSING_TEXT = "Cuộc trò chuyện đã kết thúc. Bạn cần thêm gì cứ nhắn tiếp nhé.";
    private static final Set<String> CLOSED = Set.of("RESOLVED", "CLOSED");
    private static final Set<String> STATUSES =
            Set.of("BOT_HANDLING", "PENDING_AGENT", "AGENT_HANDLING", "RESOLVED", "CLOSED");
    /**
     * Lý do NHÂN VIÊN được chọn. {@code QUOTA_EXCEEDED} và {@code LLM_ERROR} chỉ HỆ THỐNG ghi: cho người chọn
     * thì chọn QUOTA_EXCEEDED là tự loại lượt chuyển giao khỏi chỉ số chất lượng AI.
     */
    private static final Set<String> REASONS = Set.of("CUSTOMER_REQUEST", "LOW_CONFIDENCE", "NO_GROUNDING",
            "NEGATIVE_SENTIMENT", "REPEATED_FAILURE", "WRITE_TOOL_APPROVAL");
    private static final Set<String> SYSTEM_REASONS = Set.of("QUOTA_EXCEEDED", "LLM_ERROR");

    /** UC026 — sự kiện kích hoạt tóm tắt {@code CLOSING} (lược đồ {@code docs/events/crm.conversation.closed.v1.json}). */
    static final String TOPIC_CLOSED = "crm.conversation.closed";
    static final String EVENT_CLOSED = "ConversationClosed";
    static final String AGGREGATE_CONVERSATION = "conversation";

    private static final Logger log = LoggerFactory.getLogger(InboxService.class);

    private final InboxRepository repo;
    private final ContactQueryRepository contacts;
    private final TenantTransactionScope scope;
    private final AuditLogWriter audit;
    private final ObjectMapper json;
    private final AssignmentService assignment;
    private final OutboxService outbox;
    private final SummaryService summaries;
    private final AiInteractionService aiInteractions;
    private final LeadRepository leads;
    private final TransactionTemplate tx;

    public InboxService(InboxRepository repo, ContactQueryRepository contacts, TenantTransactionScope scope,
                        AuditLogWriter audit, ObjectMapper json, AssignmentService assignment, OutboxService outbox,
                        SummaryService summaries, AiInteractionService aiInteractions, LeadRepository leads,
                        TransactionTemplate tx) {
        this.repo = repo;
        this.contacts = contacts;
        this.scope = scope;
        this.audit = audit;
        this.json = json;
        this.assignment = assignment;
        this.outbox = outbox;
        this.summaries = summaries;
        this.aiInteractions = aiInteractions;
        this.leads = leads;
        this.tx = tx;
    }

    // ── UC012: đọc ──────────────────────────────────────────────────────────────

    /** Không {@code readOnly}: đồng thời ghi mốc "đang trực" của người đang mở Hộp thư (UC014 6.1). */
    @Transactional
    public PageResponse<ConversationSummary> list(UUID tenantId, Actor actor, String scopeParam,
                                                  List<String> statuses, String channelType, UUID tagId,
                                                  String keyword, int page, int size) {
        scope.apply(tenantId);
        assignment.touchPresence(tenantId, actor.userId());
        String sc = scopeParam == null ? "all" : scopeParam;
        if (!Set.of("all", "mine", "unassigned").contains(sc)) {
            throw invalid("scope chỉ nhận all, mine hoặc unassigned.");
        }
        if (statuses != null && !STATUSES.containsAll(statuses)) {
            throw invalid("Trạng thái hội thoại không hợp lệ.");
        }
        if (channelType != null && !Set.of("WEB_WIDGET", "ZALO", "FACEBOOK").contains(channelType)) {
            throw invalid("Loại kênh không hợp lệ.");
        }
        int p = Math.max(0, page);
        int s = Math.min(Math.max(1, size), 100);
        Filter f = new Filter(sc, actor.userId(), statuses, channelType, tagId, keyword, p, s);
        List<ConvRow> rows = repo.search(tenantId, f);
        Map<UUID, List<TagDto>> tags = repo.tagsOf(tenantId,
                rows.stream().map(ConvRow::contactId).filter(Objects::nonNull).toList());
        return PageResponse.of(rows.stream().map(r -> summary(r, tags)).toList(), p, s, repo.count(tenantId, f));
    }

    @Transactional(readOnly = true)
    public ConversationDetail detail(UUID tenantId, UUID conversationId) {
        scope.apply(tenantId);
        ConvRow r = require(tenantId, conversationId);
        MessagePage page = messagePage(tenantId, conversationId, null, DEFAULT_MESSAGES);
        List<TagDto> tags = r.contactId() == null ? List.of()
                : repo.tagsOf(tenantId, List.of(r.contactId())).getOrDefault(r.contactId(), List.of());
        return new ConversationDetail(r.id(), r.contactId(), r.contactName(), r.channelType(), r.status(),
                r.assignedUserId(), r.assignedUserName(), priority(r.priority()), r.lastMessageAt(), r.preview(),
                r.messageCount(), r.unreadCount(), tags, r.startedAt(),
                "BOT_HANDLING".equals(r.status()), null, 0,
                r.firstAgentResponseAt(), r.resolvedAt(), r.closedReason(),
                page.items(), page.hasMore());
    }

    @Transactional(readOnly = true)
    public MessagePage messages(UUID tenantId, UUID conversationId, Instant before, int size) {
        scope.apply(tenantId);
        require(tenantId, conversationId);
        return messagePage(tenantId, conversationId, before, Math.min(Math.max(1, size), 100));
    }

    /**
     * Cột phải của hộp thư — gộp nguồn trong MỘT lời gọi (đặc tả UC026, "REST ra ngoài"). Phần CSDL
     * (khách + tóm tắt UC026) trong một transaction ngắn; lượt AI gần nhất hỏi ai-service SAU đó, ngoài
     * transaction. ai-service lỗi thì riêng ô đó {@code null} — tóm tắt và hồ sơ khách vẫn hiện.
     * Điểm tiềm năng (UC030) chưa có nguồn dữ liệu.
     */
    public ConversationContext context(UUID tenantId, UUID conversationId) {
        ConversationContext db = tx.execute(st -> {
            scope.apply(tenantId);
            ConvRow r = require(tenantId, conversationId);
            ContactDto contact = r.contactId() == null ? null
                    : contacts.findById(tenantId, r.contactId()).orElse(null);
            UUID openLeadId = r.contactId() == null ? null
                    : leads.findOpenByContact(tenantId, r.contactId()).map(LeadRow::id).orElse(null);
            ScoreRow scoreRow = r.contactId() == null ? null
                    : (openLeadId != null
                            ? leads.scores(tenantId, openLeadId, 1).stream().findFirst().orElse(null)
                            : leads.latestScoreOfContact(tenantId, r.contactId()).orElse(null));
            ScoreDto leadScore = scoreRow == null ? null : LeadScoringService.toScoreDto(json, scoreRow);
            return new ConversationContext(contact, summaries.current(tenantId, conversationId), null,
                    leadScore, openLeadId);
        });
        Object lastAi = null;
        try {
            // Ô này để nhân viên KIỂM câu trả lời (bám nguồn, trích dẫn, lý do từ chối) — bỏ qua lượt tóm
            // tắt (UC026 cũng ghi một lượt SUMMARY), lấy lượt trả lời khách mới nhất trong 5 lượt gần nhất.
            lastAi = aiInteractions.list(null, null, null, conversationId, null, null, 0, 5).items().stream()
                    .filter(l -> !"SUMMARY".equals(l.route()))
                    .findFirst().orElse(null);
        } catch (BusinessException ex) {
            log.warn("Cột ngữ cảnh {}: không đọc được lượt AI gần nhất ({})", conversationId, ex.getCode());
        }
        return new ConversationContext(db.contact(), db.summary(), lastAi, db.leadScore(), db.openLeadId());
    }

    /** UC012 bước 10. Không ghi nhật ký: chỉ là trạng thái hiển thị, không phải thao tác nghiệp vụ. */
    @Transactional
    public void markRead(UUID tenantId, UUID conversationId) {
        scope.apply(tenantId);
        require(tenantId, conversationId);
        repo.markRead(tenantId, conversationId);
    }

    // ── UC013: nhân viên trả lời ────────────────────────────────────────────────

    @Transactional
    public MessageDto send(UUID tenantId, Actor actor, UUID conversationId, String rawContent, String contentType) {
        scope.apply(tenantId);
        String content = rawContent == null ? "" : rawContent.strip();
        if (content.isEmpty()) {
            throw invalid("Tin nhắn không được để trống.");
        }
        if (content.length() > MAX_CONTENT) {
            throw invalid("Tin nhắn tối đa 4.000 ký tự.");
        }
        if (contentType != null && !"TEXT".equals(contentType)) {
            throw invalid("Hiện chỉ gửi được tin dạng chữ.");
        }
        ConvRow r = repo.lock(tenantId, conversationId).orElseThrow(InboxService::notFound);
        if (CLOSED.contains(r.status())) {
            throw new AppException("Hội thoại đã đóng — đợi khách nhắn lại.", HttpStatus.CONFLICT);
        }
        if (r.assignedUserId() == null) {
            // Gửi tin vào hội thoại chưa ai nhận = tự nhận; AI ngừng tự trả lời
            repo.assign(tenantId, conversationId, actor.userId());
            assignment.accepted(tenantId, conversationId, actor.userId());
            audit.recordUserAction(tenantId, actor.userId(), "CONVERSATION_ASSIGNED", "CONVERSATION",
                    conversationId, Map.of("assigneeUserId", actor.userId().toString(), "via", "FIRST_REPLY"));
        } else if (!r.assignedUserId().equals(actor.userId()) && !actor.admin()) {
            throw new AppException("Hội thoại đang do " + nameOr(r.assignedUserName()) + " phụ trách.",
                    HttpStatus.FORBIDDEN);
        } else if (!"AGENT_HANDLING".equals(r.status())) {
            repo.assign(tenantId, conversationId, r.assignedUserId());
        }
        // Kênh duy nhất đang chạy là widget: khách nhận qua lần hỏi tin mới kế tiếp → coi như đã giao.
        // Zalo/Facebook cần bộ chuyển đổi kênh gửi ra ngoài (chưa có) → để PENDING cho tiến trình gửi.
        String delivery = "WEB_WIDGET".equals(r.channelType()) ? "DELIVERED" : "PENDING";
        return toDto(repo.insertMessage(tenantId, conversationId, "AGENT", actor.userId(), content, delivery));
    }

    // ── UC015 / UC014: phân công, chuyển giao, đóng ─────────────────────────────

    @Transactional
    public ConversationSummary assign(UUID tenantId, Actor actor, UUID conversationId, UUID assigneeUserId) {
        scope.apply(tenantId);
        ConvRow r = repo.lock(tenantId, conversationId).orElseThrow(InboxService::notFound);
        if (CLOSED.contains(r.status())) {
            throw new AppException("Hội thoại đã đóng.", HttpStatus.CONFLICT);
        }
        UUID target = assigneeUserId == null ? actor.userId() : assigneeUserId;
        if (!actor.admin()) {
            if (!target.equals(actor.userId())) {
                throw new AppException("Chỉ quản trị viên được giao hội thoại cho người khác.", HttpStatus.FORBIDDEN);
            }
            if (r.assignedUserId() != null && !r.assignedUserId().equals(actor.userId())) {
                throw new AppException("Hội thoại đang do " + nameOr(r.assignedUserName()) + " phụ trách.",
                        HttpStatus.FORBIDDEN);
            }
        }
        if (repo.activeUserName(tenantId, target).isEmpty()) {
            throw invalid("Người được giao không thuộc doanh nghiệp hoặc đã bị khoá.");
        }
        repo.assign(tenantId, conversationId, target);
        assignment.accepted(tenantId, conversationId, target);
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("assigneeUserId", target.toString());
        data.put("previousAssigneeUserId", r.assignedUserId() == null ? null : r.assignedUserId().toString());
        audit.recordUserAction(tenantId, actor.userId(), "CONVERSATION_ASSIGNED", "CONVERSATION", conversationId, data);
        ConvRow after = require(tenantId, conversationId);
        return summary(after, repo.tagsOf(tenantId, after.contactId() == null ? List.of() : List.of(after.contactId())));
    }

    @Transactional
    public HandoffEvent handoff(UUID tenantId, Actor actor, UUID conversationId, String direction, String reason) {
        scope.apply(tenantId);
        if (reason != null && SYSTEM_REASONS.contains(reason)) {
            throw invalid("Lý do này do hệ thống tự ghi, nhân viên không chọn được.");
        }
        if (reason == null || !REASONS.contains(reason)) {
            throw invalid("Lý do chuyển giao không hợp lệ.");
        }
        ConvRow r = repo.lock(tenantId, conversationId).orElseThrow(InboxService::notFound);
        if (CLOSED.contains(r.status())) {
            throw new AppException("Hội thoại đã đóng.", HttpStatus.CONFLICT);
        }
        HandoffEventRow ev;
        if ("AGENT_TO_BOT".equals(direction)) {
            requireHolderOrAdmin(r, actor);
            if ("BOT_HANDLING".equals(r.status())) {
                throw new AppException("Tác tử AI đang giữ hội thoại này rồi.", HttpStatus.CONFLICT);
            }
            if (repo.blockedByQuota(tenantId, conversationId)) {
                throw new AppException("Hạn mức hội thoại của gói đã hết — tác tử AI chưa trả lời được. "
                        + "Nâng cấp gói hoặc để nhân viên tiếp tục hỗ trợ.", HttpStatus.CONFLICT);
            }
            repo.returnToBot(tenantId, conversationId);
            ev = assignment.recordHandoff(tenantId, conversationId, direction, reason, "AGENT", actor.userId());
        } else if ("BOT_TO_AGENT".equals(direction)) {
            if (!"BOT_HANDLING".equals(r.status())) {
                throw new AppException("Hội thoại đã ở phía nhân viên.", HttpStatus.CONFLICT);
            }
            repo.handoffToAgent(tenantId, conversationId, reason);
            ev = assignment.recordHandoff(tenantId, conversationId, direction, reason, "AGENT", actor.userId());
            // UC014 b6 — nhân viên lấy khỏi AI thì cũng tự giao theo chế độ của doanh nghiệp
            assignment.autoAssign(tenantId, conversationId, null);
            ev = assignment.event(tenantId, ev.id()).orElse(ev);
        } else {
            throw invalid("direction chỉ nhận BOT_TO_AGENT hoặc AGENT_TO_BOT.");
        }
        audit.recordUserAction(tenantId, actor.userId(), "CONVERSATION_HANDOFF", "CONVERSATION", conversationId,
                Map.of("direction", direction, "reason", reason));
        return new HandoffEvent(ev.id(), ev.direction(), ev.reason(), ev.triggeredBy(),
                ev.countsAgainstAiQuality(), ev.toUserId(), ev.queuedAt(), ev.acceptedAt(), ev.occurredAt());
    }

    /**
     * UC015 1a — trả hội thoại về hàng chờ, bắt nhập lý do. Rồi tự giao lại theo chế độ của doanh nghiệp,
     * KHÔNG giao lại cho chính người vừa trả (nếu không thì vừa trả xong đã bị giao về lại).
     */
    @Transactional
    public ConversationSummary release(UUID tenantId, Actor actor, UUID conversationId, String reason) {
        scope.apply(tenantId);
        String why = reason == null ? "" : reason.strip();
        if (why.length() < 5 || why.length() > 200) {
            throw invalid("Lý do trả về hàng chờ cần từ 5 đến 200 ký tự.");
        }
        ConvRow r = repo.lock(tenantId, conversationId).orElseThrow(InboxService::notFound);
        if (CLOSED.contains(r.status())) {
            throw new AppException("Hội thoại đã đóng.", HttpStatus.CONFLICT);
        }
        if (r.assignedUserId() == null) {
            throw new AppException("Hội thoại đang ở hàng chờ rồi.", HttpStatus.CONFLICT);
        }
        requireHolderOrAdmin(r, actor);
        assignment.unassign(tenantId, conversationId);
        audit.recordUserAction(tenantId, actor.userId(), "CONVERSATION_RELEASED", "CONVERSATION", conversationId,
                Map.of("previousAssigneeUserId", r.assignedUserId().toString(), "reasonLength", why.length()));
        assignment.autoAssign(tenantId, conversationId, r.assignedUserId());
        ConvRow after = require(tenantId, conversationId);
        return summary(after, repo.tagsOf(tenantId, after.contactId() == null ? List.of() : List.of(after.contactId())));
    }

    /** UC015 b3 — ô "Giao cho…": ai đang trực, đang giữ bao nhiêu hội thoại. */
    @Transactional(readOnly = true)
    public List<Assignee> assignees(UUID tenantId) {
        scope.apply(tenantId);
        return assignment.assignees(tenantId);
    }

    /**
     * Số trên menu "Hộp thư": hội thoại đang CHỜ NHÂN VIÊN mà chưa ai nhận. Chỉ đọc — KHÔNG ghi mốc
     * "đang trực" như {@link #list}: menu hỏi định kỳ trên mọi trang, ghi mốc ở đây thì ai mở dashboard
     * (dù đang xem Deal) cũng thành "đang trực" và bị tự giao hội thoại (UC014).
     */
    @Transactional(readOnly = true)
    public long waitingCount(UUID tenantId, Actor actor) {
        scope.apply(tenantId);
        return repo.count(tenantId, new Filter("unassigned", actor.userId(), List.of("PENDING_AGENT"),
                null, null, null, 0, 1));
    }

    /** Thanh cảnh báo của quản trị viên (UC014 6.2, 7.2). */
    @Transactional(readOnly = true)
    public QueueStatus queueStatus(UUID tenantId, Actor actor) {
        scope.apply(tenantId);
        if (!actor.admin()) {
            throw new AppException("Chỉ quản trị viên xem được tình trạng hàng chờ.", HttpStatus.FORBIDDEN);
        }
        return assignment.queueStatus(tenantId);
    }

    @Transactional
    public ConversationSummary changeStatus(UUID tenantId, Actor actor, UUID conversationId, String status,
                                            String reason) {
        scope.apply(tenantId);
        if (!CLOSED.contains(status == null ? "" : status)) {
            throw invalid("Chỉ chuyển được sang RESOLVED hoặc CLOSED.");
        }
        if (reason != null && reason.length() > 50) {
            throw invalid("Lý do đóng tối đa 50 ký tự.");
        }
        ConvRow r = repo.lock(tenantId, conversationId).orElseThrow(InboxService::notFound);
        if (CLOSED.contains(r.status())) {
            throw new AppException("Hội thoại đã đóng rồi.", HttpStatus.CONFLICT);
        }
        requireHolderOrAdmin(r, actor);
        repo.close(tenantId, conversationId, status, reason);
        // Khách thấy câu kết thúc ở lần hỏi tin mới kế tiếp; nhắn tiếp thì widget mở hội thoại mới
        repo.insertMessage(tenantId, conversationId, "SYSTEM", null, CLOSING_TEXT, "DELIVERED");
        audit.recordUserAction(tenantId, actor.userId(), "CONVERSATION_STATUS_CHANGED", "CONVERSATION",
                conversationId, Map.of("from", r.status(), "to", status));
        ConvRow after = require(tenantId, conversationId);
        // UC026 bước 1 (trigger CLOSING): sự kiện đi CÙNG transaction với việc đóng (ADR-0003) — rollback thì
        // không có tóm tắt cho một hội thoại chưa đóng. Không chở nội dung tin: worker đọc lịch sử qua
        // /internal, sự kiện nằm trên Kafka 7 ngày còn tin nhắn là dữ liệu cá nhân (NĐ 13).
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("conversation_id", conversationId.toString());
        payload.put("closed_by", actor.userId().toString());
        if (reason != null && !reason.isBlank()) {
            payload.put("close_reason", reason);
        }
        payload.put("closed_at", Instant.now().toString());
        payload.put("message_count", after.messageCount());
        outbox.append(tenantId, AGGREGATE_CONVERSATION, conversationId, EVENT_CLOSED, TOPIC_CLOSED, payload);
        return summary(after, repo.tagsOf(tenantId, after.contactId() == null ? List.of() : List.of(after.contactId())));
    }

    // ── nội bộ ──────────────────────────────────────────────────────────────────

    /** Đã có người giữ thì chỉ người đó hoặc quản trị viên; chưa ai giữ thì nhân viên nào cũng được. */
    private static void requireHolderOrAdmin(ConvRow r, Actor actor) {
        if (r.assignedUserId() != null && !r.assignedUserId().equals(actor.userId()) && !actor.admin()) {
            throw new AppException("Hội thoại đang do " + nameOr(r.assignedUserName()) + " phụ trách.",
                    HttpStatus.FORBIDDEN);
        }
    }

    private MessagePage messagePage(UUID tenantId, UUID conversationId, Instant before, int limit) {
        List<MsgRow> rows = repo.messages(tenantId, conversationId, before, limit + 1);
        boolean hasMore = rows.size() > limit;
        List<MsgRow> page = new ArrayList<>(hasMore ? rows.subList(0, limit) : rows);
        java.util.Collections.reverse(page);     // tăng dần theo thời gian để hiển thị
        Instant cursor = hasMore && !page.isEmpty() ? page.get(0).sentAt() : null;
        return new MessagePage(page.stream().map(this::toDto).toList(), hasMore, cursor);
    }

    private ConvRow require(UUID tenantId, UUID conversationId) {
        return repo.find(tenantId, conversationId).orElseThrow(InboxService::notFound);
    }

    private static ConversationSummary summary(ConvRow r, Map<UUID, List<TagDto>> tags) {
        return new ConversationSummary(r.id(), r.contactId(), r.contactName(), r.channelType(), r.status(),
                r.assignedUserId(), r.assignedUserName(), priority(r.priority()), r.lastMessageAt(), r.preview(),
                r.messageCount(), r.unreadCount(),
                r.contactId() == null ? List.of() : tags.getOrDefault(r.contactId(), List.of()), r.startedAt());
    }

    /** CSDL lưu chữ (LOW…URGENT), hợp đồng khai số nguyên để sắp xếp được. */
    static int priority(String p) {
        return switch (p == null ? "NORMAL" : p) {
            case "LOW" -> 0;
            case "HIGH" -> 2;
            case "URGENT" -> 3;
            default -> 1;
        };
    }

    private MessageDto toDto(MsgRow m) {
        List<CitationDto> citations = new ArrayList<>();
        for (JsonNode c : readJson(m.metadataJson()).path("citations")) {
            String title = c.path("title").asText(null);
            citations.add(new CitationDto(c.path("chunkId").asText(null), c.path("documentId").asText(null),
                    title == null ? "Tài liệu không tên" : title, null, c.path("snippet").asText(null)));
        }
        List<Object> attachments = new ArrayList<>();
        readJson(m.attachmentsJson()).forEach(attachments::add);
        return new MessageDto(m.id(), m.senderType(), m.senderUserId(), m.senderName(), m.content(),
                m.contentType(), m.deliveryStatus(), null, attachments, m.aiInteractionId(), citations,
                m.createdAt(), m.sentAt());
    }

    private JsonNode readJson(String raw) {
        try {
            return raw == null ? json.createObjectNode() : json.readTree(raw);
        } catch (JsonProcessingException e) {
            return json.createObjectNode();
        }
    }

    private static String nameOr(String name) {
        return name == null || name.isBlank() ? "một nhân viên khác" : name;
    }

    private static AppException notFound() {
        return new AppException("Không tìm thấy hội thoại.", HttpStatus.NOT_FOUND);
    }

    private static AppException invalid(String msg) {
        return new AppException(msg, HttpStatus.UNPROCESSABLE_ENTITY);
    }
}
