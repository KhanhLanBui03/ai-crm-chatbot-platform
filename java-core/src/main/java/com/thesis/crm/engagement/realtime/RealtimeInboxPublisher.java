package com.thesis.crm.engagement.realtime;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.thesis.crm.engagement.dto.response.ContactDtos.TagDto;
import com.thesis.crm.engagement.inbox.InboxDtos.CitationDto;
import com.thesis.crm.engagement.inbox.InboxDtos.ConversationSummary;
import com.thesis.crm.engagement.inbox.InboxDtos.MessageDto;
import com.thesis.crm.engagement.inbox.InboxRepository;
import com.thesis.crm.engagement.inbox.InboxRepository.ConvRow;
import com.thesis.crm.engagement.inbox.InboxRepository.MsgRow;
import com.thesis.crm.security.TenantTransactionScope;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Phát khung realtime cho hộp thư. Bean RIÊNG chứ không gộp vào {@code InboxService} có chủ đích:
 * các phương thức này {@code @Transactional} (vì {@link TenantTransactionScope#apply} bắt buộc chạy
 * trong transaction — luật 3), mà gọi một phương thức {@code @Transactional} từ chính bean đó là
 * self-invocation, proxy không chạy, transaction không mở. {@code InboxService} và
 * {@code WidgetService} gọi SANG bean này nên proxy có hiệu lực.
 *
 * <p>Đọc LẠI bản ghi trong tenant-scope (không tin dữ liệu truyền vào): {@code tenant_id} vẫn chỉ
 * đến từ ngữ cảnh đã xác thực của người gọi. Gọi SAU khi transaction ghi đã commit — bản ghi mới
 * mới nhìn thấy được, và một lỗi phát khung không được kéo ngã giao dịch nghiệp vụ.
 *
 * <p>Hai hàm {@code summary}/{@code toMessageDto} là bản sao gọn của mapper trong {@code InboxService}
 * (nguồn gốc ở đó) — khung bắt buộc mang đúng shape {@code HoiThoaiTomTat}/{@code TinNhan} của
 * {@code dashboard-api.yaml}, đổi hợp đồng thì sửa cả hai chỗ.
 */
@Service
public class RealtimeInboxPublisher {

    private final InboxRepository repo;
    private final RealtimeHub hub;
    private final TenantTransactionScope scope;
    private final ObjectMapper json;

    public RealtimeInboxPublisher(InboxRepository repo, RealtimeHub hub, TenantTransactionScope scope,
                                  ObjectMapper json) {
        this.repo = repo;
        this.hub = hub;
        this.scope = scope;
        this.json = json;
    }

    /** CONVERSATION_UPDATED → toàn tenant: danh sách hộp thư của mọi nhân viên sáng lên. */
    @Transactional(readOnly = true)
    public void phatHoiThoaiDoi(UUID tenantId, UUID conversationId) {
        scope.apply(tenantId);
        repo.find(tenantId, conversationId)
                .ifPresent(r -> hub.hoiThoaiDoi(tenantId, summary(r, tenantId)));
    }

    /** MESSAGE_CREATED → các phiên đang xem hội thoại đó. Đọc tin theo id rồi dựng {@code TinNhan}. */
    @Transactional(readOnly = true)
    public void phatTinNhanMoi(UUID tenantId, UUID conversationId, UUID messageId) {
        scope.apply(tenantId);
        repo.findMessage(tenantId, conversationId, messageId)
                .ifPresent(m -> hub.tinNhanMoi(tenantId, conversationId, toMessageDto(m)));
    }

    /** HANDOFF_REQUESTED → toàn tenant: nhân viên biết có hội thoại cần người tiếp quản. */
    @Transactional(readOnly = true)
    public void phatChuyenGiao(UUID tenantId, UUID conversationId, String lyDo) {
        scope.apply(tenantId);
        repo.find(tenantId, conversationId)
                .ifPresent(r -> hub.yeuCauChuyenGiao(tenantId, conversationId, lyDo, summary(r, tenantId)));
    }

    // ── Mapper (bản sao gọn của InboxService) ────────────────────────────────────

    private ConversationSummary summary(ConvRow r, UUID tenantId) {
        List<TagDto> tags = r.contactId() == null ? List.of()
                : repo.tagsOf(tenantId, List.of(r.contactId())).getOrDefault(r.contactId(), List.of());
        return new ConversationSummary(r.id(), r.contactId(), r.contactName(), r.channelType(), r.status(),
                r.assignedUserId(), r.assignedUserName(), priority(r.priority()), r.lastMessageAt(), r.preview(),
                r.messageCount(), r.unreadCount(), tags, r.startedAt());
    }

    private MessageDto toMessageDto(MsgRow m) {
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
            return raw == null || raw.isBlank() ? json.createObjectNode() : json.readTree(raw);
        } catch (Exception e) {
            return json.createObjectNode();
        }
    }

    private static int priority(String p) {
        return switch (p == null ? "NORMAL" : p) {
            case "LOW" -> 0;
            case "HIGH" -> 2;
            case "URGENT" -> 3;
            default -> 1;
        };
    }
}
