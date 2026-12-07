package com.thesis.crm.sales.lead;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.thesis.crm.client.AiLeadScoreClient;
import com.thesis.crm.client.AiLeadScoreClient.ExtractedSignals;
import com.thesis.crm.client.AiLeadScoreClient.ScoreFactor;
import com.thesis.crm.client.AiLeadScoreClient.ScoreRequest;
import com.thesis.crm.client.AiLeadScoreClient.ScoreResponse;
import com.thesis.crm.client.AiServiceErrors;
import com.thesis.crm.client.AiServiceException;
import com.thesis.crm.client.AiSummaryClient.SummarizeMessage;
import com.thesis.crm.common.audit.AuditLogWriter;
import com.thesis.crm.common.exception.BusinessException;
import com.thesis.crm.engagement.dto.response.ContactDtos.ContactDto;
import com.thesis.crm.engagement.inbox.InboxRepository;
import com.thesis.crm.engagement.inbox.InboxRepository.ConvRow;
import com.thesis.crm.engagement.inbox.SummaryRepository;
import com.thesis.crm.engagement.repository.ContactQueryRepository;
import com.thesis.crm.sales.lead.LeadDtos.ScoreDto;
import com.thesis.crm.sales.lead.LeadRepository.LeadRow;
import com.thesis.crm.sales.lead.LeadRepository.ScoreRow;
import com.thesis.crm.security.TenantTransactionScope;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Chấm điểm tiềm năng cho Lead và hội thoại: đọc dữ liệu CRM/hội thoại trong transaction ngắn,
 * gọi {@code ai-service} ngoài transaction, rồi ghi vào {@code sales.lead_scores} và cập nhật ảnh chụp
 * trên {@code sales.leads}.
 */
@Service
public class LeadScoringService {

    private static final Logger log = LoggerFactory.getLogger(LeadScoringService.class);
    private static final int MAX_MESSAGES = 200;
    private static final Set<String> VALID_CONFIDENCE = Set.of("LOW", "MEDIUM", "HIGH");

    private final LeadRepository leads;
    private final InboxRepository inbox;
    private final SummaryRepository summaries;
    private final ContactQueryRepository contacts;
    private final AiLeadScoreClient ai;
    private final TenantTransactionScope scope;
    private final TransactionTemplate tx;
    private final ObjectMapper json;
    private final AuditLogWriter audit;

    public LeadScoringService(
            LeadRepository leads,
            InboxRepository inbox,
            SummaryRepository summaries,
            ContactQueryRepository contacts,
            AiLeadScoreClient ai,
            TenantTransactionScope scope,
            TransactionTemplate tx,
            ObjectMapper json,
            AuditLogWriter audit) {
        this.leads = leads;
        this.inbox = inbox;
        this.summaries = summaries;
        this.contacts = contacts;
        this.ai = ai;
        this.scope = scope;
        this.tx = tx;
        this.json = json;
        this.audit = audit;
    }

    private record LeadInput(LeadRow lead, ScoreRequest req) {}

    private record ConvInput(ConvRow conv, ContactDto contact, UUID existingLeadId, ScoreRequest req) {}

    public ScoreDto scoreLead(UUID tenantId, UUID leadId) {
        LeadInput input = tx.execute(st -> {
            scope.apply(tenantId);
            LeadRow lead = leads.find(tenantId, leadId)
                    .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "LEAD_NOT_FOUND",
                            "Không tìm thấy lead."));
            ContactDto contact = contacts.findById(tenantId, lead.contactId()).orElse(null);
            UUID convId = lead.sourceConversationId() != null
                    ? lead.sourceConversationId()
                    : leads.latestConversationOfContact(tenantId, lead.contactId()).orElse(null);
            List<SummarizeMessage> messages = convId == null ? List.of() : loadMessages(tenantId, convId);
            boolean hasPhone = contact != null && contact.phone() != null && !contact.phone().isBlank();
            boolean hasEmail = contact != null && contact.email() != null && !contact.email().isBlank();
            ScoreRequest req = new ScoreRequest(convId, messages, hasPhone, hasEmail,
                    lead.interestedProduct(), lead.budgetMin(), lead.budgetMax(), lead.urgency());
            return new LeadInput(lead, req);
        });
        if (input == null) {
            throw new IllegalStateException("Không đọc được thông tin lead.");
        }

        ScoreResponse kq = callAi(tenantId, input.req());

        return tx.execute(st -> {
            scope.apply(tenantId);
            LeadRow lead = leads.find(tenantId, leadId)
                    .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "LEAD_NOT_FOUND",
                            "Không tìm thấy lead."));
            return saveScore(tenantId, lead.id(), lead.contactId(), kq, null);
        });
    }

    public void scoreLeadBestEffort(UUID tenantId, UUID leadId) {
        try {
            scoreLead(tenantId, leadId);
        } catch (Exception ex) {
            log.warn("Không thể chấm điểm tự động ngay sau khi tạo lead {}: {}", leadId, ex.getMessage());
        }
    }

    public ScoreDto scoreConversation(UUID tenantId, UUID actorUserId, UUID conversationId) {
        ConvInput input = tx.execute(st -> {
            scope.apply(tenantId);
            ConvRow conv = inbox.find(tenantId, conversationId)
                    .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "CONVERSATION_NOT_FOUND",
                            "Không tìm thấy hội thoại."));
            if (conv.contactId() == null) {
                throw new BusinessException(HttpStatus.UNPROCESSABLE_ENTITY, "CONTACT_MISSING",
                        "Hội thoại chưa gắn khách hàng để chấm điểm.");
            }
            ContactDto contact = contacts.findById(tenantId, conv.contactId()).orElse(null);
            LeadRow openLead = leads.findOpenByContact(tenantId, conv.contactId()).orElse(null);
            List<SummarizeMessage> messages = loadMessages(tenantId, conversationId);
            boolean hasPhone = contact != null && contact.phone() != null && !contact.phone().isBlank();
            boolean hasEmail = contact != null && contact.email() != null && !contact.email().isBlank();
            ScoreRequest req = new ScoreRequest(
                    conversationId,
                    messages,
                    hasPhone,
                    hasEmail,
                    openLead != null ? openLead.interestedProduct() : null,
                    openLead != null ? openLead.budgetMin() : null,
                    openLead != null ? openLead.budgetMax() : null,
                    openLead != null ? openLead.urgency() : null);
            return new ConvInput(conv, contact, openLead != null ? openLead.id() : null, req);
        });
        if (input == null) {
            throw new IllegalStateException("Không đọc được thông tin hội thoại.");
        }

        ScoreResponse kq = callAi(tenantId, input.req());

        return tx.execute(st -> {
            scope.apply(tenantId);
            UUID leadId = leads.findOpenByContact(tenantId, input.conv().contactId())
                    .map(LeadRow::id)
                    .orElseGet(() -> {
                        ExtractedSignals ext = kq.extracted();
                        String prod = ext != null && ext.interestedProduct() != null
                                ? trimProduct(ext.interestedProduct())
                                : null;
                        BigDecimal budget = ext != null && ext.budgetVnd() != null && ext.budgetVnd().signum() > 0
                                ? ext.budgetVnd()
                                : null;
                        String urg = ext != null && ext.urgency() != null
                                && List.of("LOW", "MEDIUM", "HIGH").contains(ext.urgency())
                                ? ext.urgency()
                                : null;
                        UUID owner = input.conv().assignedUserId() != null
                                ? input.conv().assignedUserId()
                                : actorUserId;
                        UUID createdId = leads.insertAuto(tenantId, input.conv().contactId(), conversationId,
                                prod, budget, urg, owner);
                        Map<String, Object> auditData = new LinkedHashMap<>();
                        auditData.put("source", "AI_AUTO");
                        auditData.put("via", "INBOX_SCORE");
                        auditData.put("conversationId", conversationId.toString());
                        audit.recordSystemAction(tenantId, "LEAD_CREATED", "LEAD", createdId, "INFO", auditData);
                        return createdId;
                    });
            return saveScore(tenantId, leadId, input.conv().contactId(), kq, actorUserId);
        });
    }

    public static ScoreDto toScoreDto(ObjectMapper json, ScoreRow s) {
        JsonNode factors;
        try {
            factors = json.readTree(s.topFactorsJson() == null ? "[]" : s.topFactorsJson());
        } catch (JsonProcessingException e) {
            factors = json.createArrayNode();
        }
        String mode = s.modelVersion() != null && s.modelVersion().toLowerCase().startsWith("rule")
                ? "RULE"
                : "ML";
        return new ScoreDto(s.score(), s.modelVersion(), mode, factors,
                "LOW".equals(s.confidence()) ? "LOW" : "NORMAL", s.scoredAt());
    }

    // ── nội bộ ──────────────────────────────────────────────────────────────────

    private List<SummarizeMessage> loadMessages(UUID tenantId, UUID conversationId) {
        long total = summaries.countMessages(tenantId, conversationId);
        if (total <= 0) {
            return List.of();
        }
        int fetch = (int) Math.min(total, MAX_MESSAGES);
        int offset = (int) Math.max(0, total - fetch);
        return summaries.messages(tenantId, conversationId, offset, fetch).stream()
                .filter(m -> !m.redacted())
                .map(m -> new SummarizeMessage(m.senderType(), m.content() == null ? "" : m.content(), m.sentAt()))
                .toList();
    }

    private ScoreResponse callAi(UUID tenantId, ScoreRequest req) {
        try {
            return ai.score(tenantId, req);
        } catch (AiServiceException ex) {
            throw AiServiceErrors.dich(ex);
        }
    }

    private ScoreDto saveScore(UUID tenantId, UUID leadId, UUID contactId, ScoreResponse kq, UUID actorUserId) {
        short score = (short) Math.max(0, Math.min(100, kq.score()));
        String modelVersion = kq.modelVersion() == null || kq.modelVersion().isBlank()
                ? "rule-v1"
                : kq.modelVersion().strip();
        if (modelVersion.length() > 50) {
            modelVersion = modelVersion.substring(0, 50);
        }
        String confidence = kq.confidence() != null && VALID_CONFIDENCE.contains(kq.confidence())
                ? kq.confidence()
                : "MEDIUM";
        Instant scoredAt = kq.computedAt() != null ? kq.computedAt() : Instant.now();
        List<ScoreFactor> factorsList = kq.topFactors() == null ? List.of() : kq.topFactors();
        Map<String, Object> featuresMap = kq.features() == null ? Map.of() : kq.features();

        String featuresJson;
        String topFactorsJson;
        try {
            featuresJson = json.writeValueAsString(featuresMap);
            topFactorsJson = json.writeValueAsString(factorsList);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Không tuần tự hoá được kết quả chấm điểm.", e);
        }

        Map<String, Object> reasonMap = new LinkedHashMap<>();
        reasonMap.put("modelVersion", modelVersion);
        reasonMap.put("confidence", confidence);
        reasonMap.put("topFactors", factorsList);

        ExtractedSignals ext = kq.extracted();
        leads.insertScore(
                tenantId,
                leadId,
                contactId,
                score,
                modelVersion,
                featuresJson,
                topFactorsJson,
                confidence,
                scoredAt,
                reasonMap,
                ext != null ? ext.interestedProduct() : null,
                ext != null ? ext.budgetVnd() : null,
                ext != null ? ext.urgency() : null);

        if (actorUserId != null) {
            audit.recordUserAction(tenantId, actorUserId, "LEAD_SCORED", "LEAD", leadId,
                    Map.of("score", score, "modelVersion", modelVersion));
        }

        return toScoreDto(json, new ScoreRow(score, modelVersion, topFactorsJson, confidence, scoredAt));
    }

    private static String trimProduct(String raw) {
        String s = raw.strip();
        if (s.isEmpty()) {
            return null;
        }
        return s.length() > 200 ? s.substring(0, 200) : s;
    }
}
