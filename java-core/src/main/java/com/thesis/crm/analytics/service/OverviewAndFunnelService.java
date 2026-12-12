package com.thesis.crm.analytics.service;

import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.BacPheu;
import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.DiemHoiThoaiNgay;
import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.ExportReportRequest;
import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.MucLyDo;
import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.ThongKeLyDoRot;
import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.TongQuan;
import com.thesis.crm.common.audit.AuditLogWriter;
import com.thesis.crm.common.enums.ConversationStatus;
import com.thesis.crm.common.enums.LeadSource;
import com.thesis.crm.common.enums.LeadStatus;
import com.thesis.crm.common.exception.BusinessException;
import com.thesis.crm.engagement.entity.Channel;
import com.thesis.crm.engagement.entity.Conversation;
import com.thesis.crm.engagement.entity.Message;
import com.thesis.crm.platform.entity.Tenant;
import com.thesis.crm.platform.entity.User;
import com.thesis.crm.sales.entity.Deal;
import com.thesis.crm.sales.entity.Lead;
import com.thesis.crm.security.TenantTransactionScope;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * UC036 (Tổng quan & Hội thoại theo ngày), UC037 (Phễu chuyển đổi) và UC042 nhánh 4.2 (Xuất báo cáo đồng bộ).
 *
 * <p>Tổng hợp số liệu trực tiếp theo {@code tenantId} cùng PostgreSQL RLS qua Entity của các phân hệ
 * engagement, sales và analytics.
 */
@Service
public class OverviewAndFunnelService {

    static final int SO_NGAY_MAC_DINH = 30;
    private static final Set<String> NON_SIGNAL_INTENTS = Set.of("GREETING", "SMALL_TALK", "OTHER");

    private final EntityManager em;
    private final TenantTransactionScope scope;
    private final AuditLogWriter audit;

    public OverviewAndFunnelService(EntityManager em, TenantTransactionScope scope, AuditLogWriter audit) {
        this.em = em;
        this.scope = scope;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public TongQuan overview(UUID tenantId, LocalDate from, LocalDate to) {
        scope.apply(tenantId);
        KhoangThoiGian kt = chuanHoaKhoang(tenantId, from, to);

        List<Conversation> convs = em.createQuery("""
                        SELECT c FROM Conversation c
                        WHERE c.tenantId = :t AND c.createdAt >= :tu AND c.createdAt < :den""",
                        Conversation.class)
                .setParameter("t", tenantId)
                .setParameter("tu", kt.tuInstant())
                .setParameter("den", kt.denInstant())
                .getResultList();

        long started = convs.size();
        long resolved = 0;
        long botResolved = 0;
        long convHandoverCount = 0;
        long firstRespSum = 0;
        long firstRespCount = 0;
        long resolutionSum = 0;
        long resolutionCount = 0;

        for (Conversation c : convs) {
            boolean isResolved = c.getStatus() == ConversationStatus.RESOLVED
                    || c.getStatus() == ConversationStatus.CLOSED
                    || c.getResolvedAt() != null;
            if (isResolved) {
                resolved++;
                if (c.getHandoverAt() == null && c.getAssignedUserId() == null) {
                    botResolved++;
                }
            }
            if (c.getHandoverAt() != null) {
                convHandoverCount++;
            }
            if (c.getFirstAgentResponseAt() != null) {
                firstRespSum += Math.max(0, Duration.between(c.getCreatedAt(), c.getFirstAgentResponseAt()).getSeconds());
                firstRespCount++;
            }
            if (c.getResolvedAt() != null) {
                resolutionSum += Math.max(0, Duration.between(c.getCreatedAt(), c.getResolvedAt()).getSeconds());
                resolutionCount++;
            }
        }

        double botResolvedRate = resolved == 0 ? 0.0 : (double) botResolved / resolved;
        Long avgFirstResp = firstRespCount == 0 ? null : firstRespSum / firstRespCount;
        Long avgResolution = resolutionCount == 0 ? null : resolutionSum / resolutionCount;

        long pendingConversations = em.createQuery("""
                        SELECT count(c) FROM Conversation c
                        WHERE c.tenantId = :t AND c.status = :st""", Long.class)
                .setParameter("t", tenantId)
                .setParameter("st", ConversationStatus.PENDING_AGENT)
                .getSingleResult();

        long handoffEvents = em.createQuery("""
                        SELECT count(h) FROM HandoffEvent h
                        WHERE h.tenantId = :t AND h.direction = 'BOT_TO_AGENT'
                          AND h.occurredAt >= :tu AND h.occurredAt < :den""", Long.class)
                .setParameter("t", tenantId)
                .setParameter("tu", kt.tuInstant())
                .setParameter("den", kt.denInstant())
                .getSingleResult();
        long handoffs = Math.max(handoffEvents, convHandoverCount);

        long messagesIn = countMessages(tenantId, "INBOUND", kt);
        long messagesOut = countMessages(tenantId, "OUTBOUND", kt);

        long leadsCreated = em.createQuery("""
                        SELECT count(l) FROM Lead l
                        WHERE l.tenantId = :t AND l.createdAt >= :tu AND l.createdAt < :den""", Long.class)
                .setParameter("t", tenantId)
                .setParameter("tu", kt.tuInstant())
                .setParameter("den", kt.denInstant())
                .getSingleResult();

        List<Deal> wonDeals = em.createQuery("""
                        SELECT d FROM Deal d
                        WHERE d.tenantId = :t AND d.status = 'WON'
                          AND coalesce(d.closedAt, d.createdAt) >= :tu
                          AND coalesce(d.closedAt, d.createdAt) < :den""", Deal.class)
                .setParameter("t", tenantId)
                .setParameter("tu", kt.tuInstant())
                .setParameter("den", kt.denInstant())
                .getResultList();
        long dealsWon = wonDeals.size();
        BigDecimal dealValueTotal = wonDeals.stream()
                .map(Deal::getAmount)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal costVnd = em.createQuery("""
                        SELECT coalesce(sum(m.costVnd), 0) FROM MetricsDaily m
                        WHERE m.tenantId = :t AND m.metricDate BETWEEN :tu AND :den""", BigDecimal.class)
                .setParameter("t", tenantId)
                .setParameter("tu", kt.tu())
                .setParameter("den", kt.den())
                .getSingleResult();

        Instant updatedAt = em.createQuery("""
                        SELECT max(m.lastCalculatedAt) FROM MetricsDaily m WHERE m.tenantId = :t""", Instant.class)
                .setParameter("t", tenantId)
                .getSingleResult();
        if (updatedAt == null) {
            updatedAt = Instant.now();
        }

        return new TongQuan(
                updatedAt,
                started,
                resolved,
                botResolvedRate,
                handoffs,
                avgFirstResp,
                avgResolution,
                messagesIn,
                messagesOut,
                leadsCreated,
                dealsWon,
                dealValueTotal,
                costVnd != null ? costVnd : BigDecimal.ZERO,
                pendingConversations);
    }

    @Transactional(readOnly = true)
    public List<DiemHoiThoaiNgay> conversations(UUID tenantId, LocalDate from, LocalDate to, String groupBy) {
        scope.apply(tenantId);
        KhoangThoiGian kt = chuanHoaKhoang(tenantId, from, to);
        boolean byAssignee = "assignee".equalsIgnoreCase(groupBy == null ? "" : groupBy.strip());

        Map<UUID, String> channelTypes = loadChannelTypes(tenantId);
        Map<UUID, String> userNames = loadUserNames(tenantId);

        List<Conversation> convs = em.createQuery("""
                        SELECT c FROM Conversation c
                        WHERE c.tenantId = :t AND c.createdAt >= :tu AND c.createdAt < :den""",
                        Conversation.class)
                .setParameter("t", tenantId)
                .setParameter("tu", kt.tuInstant())
                .setParameter("den", kt.denInstant())
                .getResultList();

        Map<UUID, Conversation> convById = new HashMap<>();
        for (Conversation c : convs) {
            convById.put(c.getId(), c);
        }

        List<Message> msgs = em.createQuery("""
                        SELECT m FROM Message m
                        WHERE m.tenantId = :t AND m.sentAt >= :tu AND m.sentAt < :den""", Message.class)
                .setParameter("t", tenantId)
                .setParameter("tu", kt.tuInstant())
                .setParameter("den", kt.denInstant())
                .getResultList();

        // Nạp thêm conversation cho các tin nhắn thuộc hội thoại cũ tạo trước khoảng ngày lọc
        List<UUID> missingConvIds = msgs.stream()
                .map(Message::getConversationId)
                .filter(id -> !convById.containsKey(id))
                .distinct()
                .toList();
        if (!missingConvIds.isEmpty()) {
            em.createQuery("SELECT c FROM Conversation c WHERE c.tenantId = :t AND c.id IN :ids", Conversation.class)
                    .setParameter("t", tenantId)
                    .setParameter("ids", missingConvIds)
                    .getResultList()
                    .forEach(c -> convById.put(c.getId(), c));
        }

        Map<LocalDate, Map<String, Bucket>> grouped = new TreeMap<>();

        for (Conversation c : convs) {
            LocalDate date = c.getCreatedAt().atZone(kt.zone()).toLocalDate();
            String channelType = channelTypes.getOrDefault(c.getChannelId(), "WEB_WIDGET");
            UUID assigneeId = byAssignee ? c.getAssignedUserId() : null;
            String assigneeName = assigneeId != null ? userNames.get(assigneeId) : null;
            String key = byAssignee
                    ? (assigneeId != null ? assigneeId.toString() : "UNASSIGNED")
                    : channelType;

            Bucket b = grouped
                    .computeIfAbsent(date, d -> new LinkedHashMap<>())
                    .computeIfAbsent(key, k -> new Bucket(date, byAssignee ? null : channelType, assigneeId, assigneeName));

            b.started++;
            boolean isResolved = c.getStatus() == ConversationStatus.RESOLVED
                    || c.getStatus() == ConversationStatus.CLOSED
                    || c.getResolvedAt() != null;
            if (isResolved) {
                b.resolved++;
                if (c.getHandoverAt() == null && c.getAssignedUserId() == null) {
                    b.botResolved++;
                }
            }
            if (c.getHandoverAt() != null) {
                b.handoffs++;
            }
            if (c.getFirstAgentResponseAt() != null) {
                b.firstRespSum += Math.max(0, Duration.between(c.getCreatedAt(), c.getFirstAgentResponseAt()).getSeconds());
                b.firstRespCount++;
            }
        }

        for (Message m : msgs) {
            Conversation c = convById.get(m.getConversationId());
            LocalDate date = m.getSentAt().atZone(kt.zone()).toLocalDate();
            String channelType = c != null ? channelTypes.getOrDefault(c.getChannelId(), "WEB_WIDGET") : "WEB_WIDGET";
            UUID assigneeId = byAssignee && c != null ? c.getAssignedUserId() : null;
            String assigneeName = assigneeId != null ? userNames.get(assigneeId) : null;
            String key = byAssignee
                    ? (assigneeId != null ? assigneeId.toString() : "UNASSIGNED")
                    : channelType;

            Bucket b = grouped
                    .computeIfAbsent(date, d -> new LinkedHashMap<>())
                    .computeIfAbsent(key, k -> new Bucket(date, byAssignee ? null : channelType, assigneeId, assigneeName));
            if ("INBOUND".equals(m.getDirection())) {
                b.messagesIn++;
            } else if ("OUTBOUND".equals(m.getDirection())) {
                b.messagesOut++;
            }
        }

        List<DiemHoiThoaiNgay> result = new ArrayList<>();
        for (LocalDate d = kt.tu(); !d.isAfter(kt.den()); d = d.plusDays(1)) {
            Map<String, Bucket> dayBuckets = grouped.get(d);
            if (dayBuckets == null || dayBuckets.isEmpty()) {
                result.add(new DiemHoiThoaiNgay(
                        d,
                        byAssignee ? null : "WEB_WIDGET",
                        null,
                        null,
                        0, 0, 0, 0, 0, 0,
                        null));
            } else {
                for (Bucket b : dayBuckets.values()) {
                    result.add(b.toDto());
                }
            }
        }
        return result;
    }

    @Transactional(readOnly = true)
    public List<BacPheu> funnel(UUID tenantId, LocalDate from, LocalDate to, String leadSource) {
        scope.apply(tenantId);
        KhoangThoiGian kt = chuanHoaKhoang(tenantId, from, to);

        String requestedSource = null;
        if (leadSource != null && !leadSource.isBlank()) {
            requestedSource = leadSource.strip().toUpperCase(Locale.ROOT);
            if (!"AI_AUTO".equals(requestedSource) && !"MANUAL".equals(requestedSource)) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_LEAD_SOURCE",
                        "leadSource chỉ nhận AI_AUTO hoặc MANUAL.");
            }
        }

        boolean scoringEnabled = em.createQuery("""
                        SELECT count(l) FROM Lead l WHERE l.tenantId = :t AND l.currentScore IS NOT NULL""",
                        Long.class)
                .setParameter("t", tenantId)
                .getSingleResult() > 0;

        List<Conversation> convs = em.createQuery("""
                        SELECT c FROM Conversation c
                        WHERE c.tenantId = :t AND c.createdAt >= :tu AND c.createdAt < :den""",
                        Conversation.class)
                .setParameter("t", tenantId)
                .setParameter("tu", kt.tuInstant())
                .setParameter("den", kt.denInstant())
                .getResultList();

        List<Lead> leads = em.createQuery("""
                        SELECT l FROM Lead l
                        WHERE l.tenantId = :t AND l.createdAt >= :tu AND l.createdAt < :den""", Lead.class)
                .setParameter("t", tenantId)
                .setParameter("tu", kt.tuInstant())
                .setParameter("den", kt.denInstant())
                .getResultList();

        List<Deal> deals = em.createQuery("""
                        SELECT d FROM Deal d
                        WHERE d.tenantId = :t
                          AND ((d.createdAt >= :tu AND d.createdAt < :den)
                            OR (d.status = 'WON' AND coalesce(d.closedAt, d.createdAt) >= :tu
                                AND coalesce(d.closedAt, d.createdAt) < :den))""",
                        Deal.class)
                .setParameter("t", tenantId)
                .setParameter("tu", kt.tuInstant())
                .setParameter("den", kt.denInstant())
                .getResultList();

        // Map hội thoại nguồn sang nguồn Lead nếu có
        Map<UUID, String> convLeadSource = new HashMap<>();
        for (Lead l : leads) {
            if (l.getSourceConversationId() != null) {
                convLeadSource.putIfAbsent(l.getSourceConversationId(), l.getSource().name());
            }
        }

        Map<LocalDate, Map<String, FunnelBucket>> grouped = new TreeMap<>();

        for (Conversation c : convs) {
            LocalDate date = c.getCreatedAt().atZone(kt.zone()).toLocalDate();
            String src = convLeadSource.getOrDefault(c.getId(), "AI_AUTO");
            boolean hasSignal = convLeadSource.containsKey(c.getId()) || hasBuyingSignal(c);
            FunnelBucket fb = grouped
                    .computeIfAbsent(date, d -> new LinkedHashMap<>())
                    .computeIfAbsent(src, k -> new FunnelBucket(date, src));
            fb.conversationsTotal++;
            if (hasSignal) {
                fb.conversationsWithSignal++;
            }
        }

        for (Lead l : leads) {
            LocalDate date = l.getCreatedAt().atZone(kt.zone()).toLocalDate();
            String src = l.getSource() == LeadSource.MANUAL ? "MANUAL" : "AI_AUTO";
            FunnelBucket fb = grouped
                    .computeIfAbsent(date, d -> new LinkedHashMap<>())
                    .computeIfAbsent(src, k -> new FunnelBucket(date, src));
            fb.leadsCreated++;
        }

        for (Deal d : deals) {
            String src = "AI_LEAD".equals(d.getSource()) ? "AI_AUTO" : "MANUAL";
            if (!d.getCreatedAt().isBefore(kt.tuInstant()) && d.getCreatedAt().isBefore(kt.denInstant())) {
                LocalDate date = d.getCreatedAt().atZone(kt.zone()).toLocalDate();
                grouped.computeIfAbsent(date, x -> new LinkedHashMap<>())
                        .computeIfAbsent(src, k -> new FunnelBucket(date, src))
                        .dealsCreated++;
            }
            if ("WON".equals(d.getStatus())) {
                Instant wonAt = d.getClosedAt() != null ? d.getClosedAt() : d.getCreatedAt();
                if (!wonAt.isBefore(kt.tuInstant()) && wonAt.isBefore(kt.denInstant())) {
                    LocalDate date = wonAt.atZone(kt.zone()).toLocalDate();
                    FunnelBucket fb = grouped
                            .computeIfAbsent(date, x -> new LinkedHashMap<>())
                            .computeIfAbsent(src, k -> new FunnelBucket(date, src));
                    fb.dealsWon++;
                    if (d.getAmount() != null) {
                        fb.dealValueTotal = fb.dealValueTotal.add(d.getAmount());
                    }
                }
            }
        }

        List<String> sources = requestedSource != null ? List.of(requestedSource) : List.of("AI_AUTO", "MANUAL");
        List<BacPheu> result = new ArrayList<>();
        grouped.forEach((date, bySrc) -> {
            for (String src : sources) {
                FunnelBucket fb = bySrc.get(src);
                if (fb != null) {
                    result.add(fb.toDto(scoringEnabled));
                }
            }
        });

        if (result.isEmpty()) {
            for (String src : sources) {
                result.add(new BacPheu(kt.den(), src, "WEB_WIDGET", 0, 0, 0, 0, 0, BigDecimal.ZERO, scoringEnabled));
            }
        }

        result.sort(Comparator.comparing(BacPheu::statDate).thenComparing(BacPheu::leadSource));
        return result;
    }

    @Transactional(readOnly = true)
    public ThongKeLyDoRot lossReasons(UUID tenantId, LocalDate from, LocalDate to, String leadSource) {
        scope.apply(tenantId);
        KhoangThoiGian kt = chuanHoaKhoang(tenantId, from, to);

        String requestedSource = null;
        if (leadSource != null && !leadSource.isBlank()) {
            requestedSource = leadSource.strip().toUpperCase(Locale.ROOT);
            if (!"AI_AUTO".equals(requestedSource) && !"MANUAL".equals(requestedSource)) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_LEAD_SOURCE",
                        "leadSource chỉ nhận AI_AUTO hoặc MANUAL.");
            }
        }

        List<Deal> lostDeals = em.createQuery("""
                        SELECT d FROM Deal d
                        WHERE d.tenantId = :t AND d.status = 'LOST'
                          AND coalesce(d.closedAt, d.createdAt) >= :tu
                          AND coalesce(d.closedAt, d.createdAt) < :den""", Deal.class)
                .setParameter("t", tenantId)
                .setParameter("tu", kt.tuInstant())
                .setParameter("den", kt.denInstant())
                .getResultList();

        Map<String, long[]> dealCounts = new HashMap<>();
        Map<String, BigDecimal> dealValues = new HashMap<>();
        long dealsLostTotal = 0;
        BigDecimal dealsLostValueTotal = BigDecimal.ZERO;
        for (Deal d : lostDeals) {
            String src = "AI_LEAD".equals(d.getSource()) ? "AI_AUTO" : "MANUAL";
            if (requestedSource != null && !requestedSource.equals(src)) {
                continue;
            }
            String reason = d.getCloseReason() == null || d.getCloseReason().isBlank() ? "OTHER" : d.getCloseReason();
            BigDecimal amount = d.getAmount() != null ? d.getAmount() : BigDecimal.ZERO;
            dealCounts.computeIfAbsent(reason, k -> new long[1])[0]++;
            dealValues.merge(reason, amount, BigDecimal::add);
            dealsLostTotal++;
            dealsLostValueTotal = dealsLostValueTotal.add(amount);
        }

        List<Lead> disqualifiedLeads = em.createQuery("""
                        SELECT l FROM Lead l
                        WHERE l.tenantId = :t AND l.status = :st
                          AND coalesce(l.updatedAt, l.createdAt) >= :tu
                          AND coalesce(l.updatedAt, l.createdAt) < :den""", Lead.class)
                .setParameter("t", tenantId)
                .setParameter("st", LeadStatus.DISQUALIFIED)
                .setParameter("tu", kt.tuInstant())
                .setParameter("den", kt.denInstant())
                .getResultList();

        Map<String, long[]> leadCounts = new HashMap<>();
        Map<String, BigDecimal> leadValues = new HashMap<>();
        long leadsDisqualifiedTotal = 0;
        for (Lead l : disqualifiedLeads) {
            String src = l.getSource() == LeadSource.MANUAL ? "MANUAL" : "AI_AUTO";
            if (requestedSource != null && !requestedSource.equals(src)) {
                continue;
            }
            String reason = l.getDisqualifiedReason() == null || l.getDisqualifiedReason().isBlank()
                    ? "OTHER" : l.getDisqualifiedReason();
            BigDecimal est = l.getBudgetMax() != null ? l.getBudgetMax()
                    : (l.getBudgetMin() != null ? l.getBudgetMin() : BigDecimal.ZERO);
            leadCounts.computeIfAbsent(reason, k -> new long[1])[0]++;
            leadValues.merge(reason, est, BigDecimal::add);
            leadsDisqualifiedTotal++;
        }

        List<MucLyDo> dealLostReasons = toReasonItems(dealCounts, dealValues, dealsLostTotal);
        List<MucLyDo> leadDisqualifyReasons = toReasonItems(leadCounts, leadValues, leadsDisqualifiedTotal);
        return new ThongKeLyDoRot(dealsLostTotal, dealsLostValueTotal, leadsDisqualifiedTotal,
                dealLostReasons, leadDisqualifyReasons);
    }

    private static List<MucLyDo> toReasonItems(Map<String, long[]> counts, Map<String, BigDecimal> values, long total) {
        return counts.entrySet().stream()
                .map(e -> {
                    long c = e.getValue()[0];
                    BigDecimal val = values.getOrDefault(e.getKey(), BigDecimal.ZERO);
                    double share = total == 0 ? 0.0 : (double) c / total;
                    return new MucLyDo(e.getKey(), c, val, share);
                })
                .sorted(Comparator.comparingLong(MucLyDo::count).reversed()
                        .thenComparing(MucLyDo::lostValueTotal, Comparator.reverseOrder())
                        .thenComparing(MucLyDo::reason))
                .toList();
    }

    @Transactional
    public byte[] exportReport(UUID tenantId, UUID userId, ExportReportRequest req) {
        scope.apply(tenantId);
        if (req == null || req.reportType() == null || req.reportType().isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_REPORT_TYPE",
                    "Thiếu loại báo cáo cần xuất.");
        }
        String reportType = req.reportType().strip().toUpperCase(Locale.ROOT);
        String format = req.format() == null || req.format().isBlank()
                ? "CSV"
                : req.format().strip().toUpperCase(Locale.ROOT);

        if ("AUDIT_LOG".equals(reportType) && !Boolean.TRUE.equals(req.confirmPersonalData())) {
            throw new BusinessException(HttpStatus.UNPROCESSABLE_ENTITY, "PERSONAL_DATA_CONFIRMATION_REQUIRED",
                    "Báo cáo có chứa dữ liệu cá nhân. Cần xác nhận trước khi xuất.");
        }

        LocalDate from = parseDateParam(req.params(), "from");
        LocalDate to = parseDateParam(req.params(), "to");
        String leadSource = req.params() != null && req.params().get("leadSource") != null
                ? String.valueOf(req.params().get("leadSource"))
                : null;

        String csv = switch (reportType) {
            case "FUNNEL" -> buildFunnelCsv(funnel(tenantId, from, to, leadSource));
            case "CONVERSATIONS" -> buildConversationsCsv(conversations(tenantId, from, to, null));
            default -> buildOverviewCsv(overview(tenantId, from, to), conversations(tenantId, from, to, null));
        };

        Map<String, Object> auditData = new LinkedHashMap<>();
        auditData.put("reportType", reportType);
        auditData.put("format", format);
        if (from != null) {
            auditData.put("from", from.toString());
        }
        if (to != null) {
            auditData.put("to", to.toString());
        }
        audit.recordUserAction(tenantId, userId, "REPORT_EXPORTED", "REPORT", null, auditData);

        return ("\uFEFF" + csv).getBytes(StandardCharsets.UTF_8);
    }

    // ── helpers ───────────────────────────────────────────────────────────────

    private KhoangThoiGian chuanHoaKhoang(UUID tenantId, LocalDate from, LocalDate to) {
        ZoneId zone = muiGio(tenantId);
        LocalDate den = to != null ? to : LocalDate.now(zone);
        LocalDate tu = from != null ? from : den.minusDays(SO_NGAY_MAC_DINH - 1L);
        if (tu.isAfter(den)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_RANGE",
                    "Ngày bắt đầu sau ngày kết thúc.");
        }
        return new KhoangThoiGian(zone, tu, den, tu.atStartOfDay(zone).toInstant(),
                den.plusDays(1).atStartOfDay(zone).toInstant());
    }

    private long countMessages(UUID tenantId, String direction, KhoangThoiGian kt) {
        return em.createQuery("""
                        SELECT count(m) FROM Message m
                        WHERE m.tenantId = :t AND m.direction = :dir
                          AND m.sentAt >= :tu AND m.sentAt < :den""", Long.class)
                .setParameter("t", tenantId)
                .setParameter("dir", direction)
                .setParameter("tu", kt.tuInstant())
                .setParameter("den", kt.denInstant())
                .getSingleResult();
    }

    private Map<UUID, String> loadChannelTypes(UUID tenantId) {
        Map<UUID, String> map = new HashMap<>();
        em.createQuery("SELECT ch FROM Channel ch WHERE ch.tenantId = :t", Channel.class)
                .setParameter("t", tenantId)
                .getResultList()
                .forEach(ch -> map.put(ch.getId(), ch.getType()));
        return map;
    }

    private Map<UUID, String> loadUserNames(UUID tenantId) {
        Map<UUID, String> map = new HashMap<>();
        em.createQuery("SELECT u FROM User u WHERE u.tenantId = :t", User.class)
                .setParameter("t", tenantId)
                .getResultList()
                .forEach(u -> map.put(u.getId(), u.getFullName()));
        return map;
    }

    private static boolean hasBuyingSignal(Conversation c) {
        if (c.getPrimaryIntent() != null && !NON_SIGNAL_INTENTS.contains(c.getPrimaryIntent())) {
            return true;
        }
        return c.getPrimaryIntent() == null && c.getMessageCount() >= 4;
    }

    private ZoneId muiGio(UUID tenantId) {
        Tenant t = em.find(Tenant.class, tenantId);
        try {
            return ZoneId.of(t == null || t.getTimezone() == null ? "Asia/Ho_Chi_Minh" : t.getTimezone());
        } catch (Exception e) {
            return ZoneId.of("Asia/Ho_Chi_Minh");
        }
    }

    private static LocalDate parseDateParam(Map<String, Object> params, String key) {
        if (params == null || params.get(key) == null) {
            return null;
        }
        String raw = String.valueOf(params.get(key)).trim();
        if (raw.isEmpty() || "null".equals(raw)) {
            return null;
        }
        try {
            return LocalDate.parse(raw);
        } catch (Exception e) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_DATE",
                    "Tham số ngày '" + key + "' không đúng định dạng yyyy-MM-dd.");
        }
    }

    private static String buildOverviewCsv(TongQuan tq, List<DiemHoiThoaiNgay> daily) {
        StringBuilder sb = new StringBuilder();
        sb.append("Chi tieu,Gia tri\n");
        sb.append("Cap nhat luc,").append(tq.updatedAt()).append('\n');
        sb.append("Hoi thoai moi,").append(tq.conversationsStarted()).append('\n');
        sb.append("Hoi thoai da dong,").append(tq.conversationsResolved()).append('\n');
        sb.append("Ti le AI tu xu ly,").append(String.format(Locale.US, "%.2f%%", tq.botResolvedRate() * 100))
                .append('\n');
        sb.append("Hoi thoai dang cho nhan vien,").append(tq.pendingConversations()).append('\n');
        sb.append("So lan chuyen cho nguoi,").append(tq.handoffs()).append('\n');
        sb.append("Tin nhan den,").append(tq.messagesIn()).append('\n');
        sb.append("Tin nhan di,").append(tq.messagesOut()).append('\n');
        sb.append("Lead tao moi,").append(tq.leadsCreated()).append('\n');
        sb.append("Deal da thang,").append(tq.dealsWon()).append('\n');
        sb.append("Tong gia tri Deal thang (VND),").append(tq.dealValueTotal()).append('\n');
        sb.append("Chi phi AI (VND),").append(tq.costVnd()).append('\n');
        sb.append('\n');
        sb.append("Ngay,Kenh,Hoi thoai moi,Da dong,Bot tu dong,Chuyen nguoi,Tin den,Tin di\n");
        for (DiemHoiThoaiNgay d : daily) {
            sb.append(d.statDate()).append(',')
                    .append(csvCell(d.channelType())).append(',')
                    .append(d.conversationsStarted()).append(',')
                    .append(d.conversationsResolved()).append(',')
                    .append(d.botResolved()).append(',')
                    .append(d.handoffs()).append(',')
                    .append(d.messagesIn()).append(',')
                    .append(d.messagesOut()).append('\n');
        }
        return sb.toString();
    }

    private static String buildConversationsCsv(List<DiemHoiThoaiNgay> daily) {
        StringBuilder sb = new StringBuilder();
        sb.append("Ngay,Kenh,Nhan vien,Hoi thoai moi,Da dong,Bot tu dong,Chuyen nguoi,Tin den,Tin di,Phan hoi dau (s)\n");
        for (DiemHoiThoaiNgay d : daily) {
            sb.append(d.statDate()).append(',')
                    .append(csvCell(d.channelType())).append(',')
                    .append(csvCell(d.assignedUserName())).append(',')
                    .append(d.conversationsStarted()).append(',')
                    .append(d.conversationsResolved()).append(',')
                    .append(d.botResolved()).append(',')
                    .append(d.handoffs()).append(',')
                    .append(d.messagesIn()).append(',')
                    .append(d.messagesOut()).append(',')
                    .append(d.avgFirstResponseSeconds() == null ? "" : d.avgFirstResponseSeconds())
                    .append('\n');
        }
        return sb.toString();
    }

    private static String buildFunnelCsv(List<BacPheu> rows) {
        StringBuilder sb = new StringBuilder();
        sb.append("Ngay,Nguon Lead,Hoi thoai,Co tin hieu mua,Lead tao moi,Deal tao moi,Deal thang,Gia tri Deal thang (VND),Da bat cham diem\n");
        for (BacPheu b : rows) {
            sb.append(b.statDate()).append(',')
                    .append(csvCell(b.leadSource())).append(',')
                    .append(b.conversationsTotal()).append(',')
                    .append(b.conversationsWithSignal()).append(',')
                    .append(b.leadsCreated()).append(',')
                    .append(b.dealsCreated()).append(',')
                    .append(b.dealsWon()).append(',')
                    .append(b.dealValueTotal() == null ? BigDecimal.ZERO : b.dealValueTotal()).append(',')
                    .append(b.scoringEnabled()).append('\n');
        }
        return sb.toString();
    }

    private static String csvCell(String val) {
        if (val == null) {
            return "";
        }
        if (val.contains(",") || val.contains("\"") || val.contains("\n")) {
            return '"' + val.replace("\"", "\"\"") + '"';
        }
        return val;
    }

    private record KhoangThoiGian(ZoneId zone, LocalDate tu, LocalDate den, Instant tuInstant, Instant denInstant) {}

    private static final class Bucket {
        final LocalDate statDate;
        final String channelType;
        final UUID assignedUserId;
        final String assignedUserName;
        long started;
        long resolved;
        long botResolved;
        long handoffs;
        long messagesIn;
        long messagesOut;
        long firstRespSum;
        long firstRespCount;

        Bucket(LocalDate statDate, String channelType, UUID assignedUserId, String assignedUserName) {
            this.statDate = statDate;
            this.channelType = channelType;
            this.assignedUserId = assignedUserId;
            this.assignedUserName = assignedUserName;
        }

        DiemHoiThoaiNgay toDto() {
            Long avgFirst = firstRespCount == 0 ? null : firstRespSum / firstRespCount;
            return new DiemHoiThoaiNgay(statDate, channelType, assignedUserId, assignedUserName,
                    started, resolved, botResolved, handoffs, messagesIn, messagesOut, avgFirst);
        }
    }

    private static final class FunnelBucket {
        final LocalDate statDate;
        final String leadSource;
        long conversationsTotal;
        long conversationsWithSignal;
        long leadsCreated;
        long dealsCreated;
        long dealsWon;
        BigDecimal dealValueTotal = BigDecimal.ZERO;

        FunnelBucket(LocalDate statDate, String leadSource) {
            this.statDate = statDate;
            this.leadSource = leadSource;
        }

        BacPheu toDto(boolean scoringEnabled) {
            return new BacPheu(statDate, leadSource, "WEB_WIDGET", conversationsTotal, conversationsWithSignal,
                    leadsCreated, dealsCreated, dealsWon, dealValueTotal, scoringEnabled);
        }
    }
}
