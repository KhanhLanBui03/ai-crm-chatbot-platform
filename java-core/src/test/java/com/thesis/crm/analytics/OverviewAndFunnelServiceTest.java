package com.thesis.crm.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.BacPheu;
import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.DiemHoiThoaiNgay;
import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.ExportReportRequest;
import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.TongQuan;
import com.thesis.crm.analytics.service.OverviewAndFunnelService;
import com.thesis.crm.common.audit.AuditLogWriter;
import com.thesis.crm.common.enums.ConversationStatus;
import com.thesis.crm.common.enums.LeadSource;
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
import jakarta.persistence.TypedQuery;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

/** Unit test UC036 · UC037 · UC042 nhánh 4.2 không cần Docker/Testcontainers. */
@ExtendWith(MockitoExtension.class)
class OverviewAndFunnelServiceTest {

    @Mock EntityManager em;
    @Mock TenantTransactionScope scope;
    @Mock AuditLogWriter audit;

    private OverviewAndFunnelService service;
    private UUID tenantId;
    private UUID userId;

    @BeforeEach
    void setUp() {
        service = new OverviewAndFunnelService(em, scope, audit);
        tenantId = UUID.randomUUID();
        userId = UUID.randomUUID();
        Tenant tenant = new Tenant();
        tenant.setTimezone("Asia/Ho_Chi_Minh");
        lenient().when(em.find(Tenant.class, tenantId)).thenReturn(tenant);
    }

    @Test
    void overview_tinhDungCacChiSoTuDuLieuThat() {
        UUID chId = UUID.randomUUID();
        UUID idId = UUID.randomUUID();
        UUID contactId = UUID.randomUUID();

        Conversation cBot = new Conversation(tenantId, chId, idId, contactId);
        cBot.setStatus(ConversationStatus.RESOLVED);
        cBot.setResolvedAt(Instant.now());

        Conversation cAgent = new Conversation(tenantId, chId, idId, contactId);
        cAgent.setStatus(ConversationStatus.RESOLVED);
        cAgent.markHandover("CUSTOMER_REQUEST", Instant.now());
        cAgent.assignTo(userId, Instant.now());
        cAgent.setResolvedAt(Instant.now());

        Deal wonDeal = new Deal(tenantId, contactId, UUID.randomUUID(), UUID.randomUUID(), "Đơn A", "AI_LEAD");
        wonDeal.setStatus("WON", Instant.now());
        wonDeal.setAmount(new BigDecimal("15000000"));

        mockQuery("SELECT c FROM Conversation c", Conversation.class, List.of(cBot, cAgent));
        mockSingleResult("SELECT count(c) FROM Conversation c", Long.class, 3L);
        mockSingleResult("SELECT count(h) FROM HandoffEvent h", Long.class, 2L);
        mockMessagesCount(10L, 12L);
        mockSingleResult("SELECT count(l) FROM Lead l", Long.class, 4L);
        mockQuery("SELECT d FROM Deal d", Deal.class, List.of(wonDeal));
        mockSingleResult("SELECT coalesce(sum(m.costVnd), 0)", BigDecimal.class, new BigDecimal("2500.5000"));
        mockSingleResult("SELECT max(m.lastCalculatedAt)", Instant.class, Instant.parse("2026-11-23T03:00:00Z"));

        TongQuan kq = service.overview(tenantId, LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 23));

        verify(scope).apply(tenantId);
        assertThat(kq.conversationsStarted()).isEqualTo(2);
        assertThat(kq.conversationsResolved()).isEqualTo(2);
        assertThat(kq.botResolvedRate()).isEqualTo(0.5);
        assertThat(kq.pendingConversations()).isEqualTo(3);
        assertThat(kq.handoffs()).isEqualTo(2);
        assertThat(kq.messagesIn()).isEqualTo(10);
        assertThat(kq.messagesOut()).isEqualTo(12);
        assertThat(kq.leadsCreated()).isEqualTo(4);
        assertThat(kq.dealsWon()).isEqualTo(1);
        assertThat(kq.dealValueTotal()).isEqualByComparingTo("15000000");
        assertThat(kq.costVnd()).isEqualByComparingTo("2500.5000");
        assertThat(kq.updatedAt()).isEqualTo(Instant.parse("2026-11-23T03:00:00Z"));
    }

    @Test
    void overview_ngayBatDauSauNgayKetThuc_nem400() {
        BusinessException ex = catchThrowableOfType(
                () -> service.overview(tenantId, LocalDate.of(2026, 11, 23), LocalDate.of(2026, 11, 20)),
                BusinessException.class);
        assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(ex.getCode()).isEqualTo("INVALID_RANGE");
    }

    @Test
    void conversations_gomTheoNgayVaLapDayNgayTrong() {
        UUID chId = UUID.randomUUID();
        Channel ch = mock(Channel.class);
        when(ch.getId()).thenReturn(chId);
        when(ch.getType()).thenReturn("WEB_WIDGET");

        Conversation conv = new Conversation(tenantId, chId, UUID.randomUUID(), UUID.randomUUID());
        ReflectionTestUtils.setField(conv, "id", UUID.randomUUID());
        ReflectionTestUtils.setField(conv, "createdAt", Instant.parse("2026-11-22T05:00:00Z"));
        conv.setStatus(ConversationStatus.RESOLVED);

        mockQuery("SELECT ch FROM Channel ch", Channel.class, List.of(ch));
        mockQuery("SELECT u FROM User u", User.class, List.of());
        mockQuery("SELECT c FROM Conversation c", Conversation.class, List.of(conv));
        mockQuery("SELECT m FROM Message m", Message.class, List.of());

        List<DiemHoiThoaiNgay> rows = service.conversations(
                tenantId, LocalDate.of(2026, 11, 21), LocalDate.of(2026, 11, 23), "channel");

        assertThat(rows).hasSize(3);
        assertThat(rows.get(0).statDate()).isEqualTo(LocalDate.of(2026, 11, 21));
        assertThat(rows.get(0).conversationsStarted()).isZero();
        assertThat(rows.get(1).statDate()).isEqualTo(LocalDate.of(2026, 11, 22));
        assertThat(rows.get(1).conversationsStarted()).isEqualTo(1);
        assertThat(rows.get(1).botResolved()).isEqualTo(1);
        assertThat(rows.get(2).statDate()).isEqualTo(LocalDate.of(2026, 11, 23));
        assertThat(rows.get(2).conversationsStarted()).isZero();
    }

    @Test
    void funnel_nguonKhongHopLe_nem400_va_tachNguonDung() {
        BusinessException ex = catchThrowableOfType(
                () -> service.funnel(tenantId, LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 23), "ZALO"),
                BusinessException.class);
        assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(ex.getCode()).isEqualTo("INVALID_LEAD_SOURCE");

        UUID contactId = UUID.randomUUID();
        Conversation conv = new Conversation(tenantId, UUID.randomUUID(), UUID.randomUUID(), contactId);
        ReflectionTestUtils.setField(conv, "id", UUID.randomUUID());
        ReflectionTestUtils.setField(conv, "createdAt", Instant.parse("2026-11-23T02:00:00Z"));
        conv.setPrimaryIntent("PRICING_POLICY");

        Lead lead = new Lead(tenantId, contactId, LeadSource.AI_AUTO);
        ReflectionTestUtils.setField(lead, "createdAt", Instant.parse("2026-11-23T02:05:00Z"));
        lead.setSourceConversationId(conv.getId());

        mockSingleResult("SELECT count(l) FROM Lead l", Long.class, 0L);
        mockQuery("SELECT c FROM Conversation c", Conversation.class, List.of(conv));
        mockQuery("SELECT l FROM Lead l", Lead.class, List.of(lead));
        mockQuery("SELECT d FROM Deal d", Deal.class, List.of());

        List<BacPheu> rows = service.funnel(tenantId, LocalDate.of(2026, 11, 23), LocalDate.of(2026, 11, 23), "AI_AUTO");
        assertThat(rows).hasSize(1);
        assertThat(rows.get(0).conversationsTotal()).isEqualTo(1);
        assertThat(rows.get(0).conversationsWithSignal()).isEqualTo(1);
        assertThat(rows.get(0).leadsCreated()).isEqualTo(1);
        assertThat(rows.get(0).scoringEnabled()).isFalse();
    }

    @Test
    void exportReport_auditLogKhongXacNhan_nem422_va_funnelGhiAuditLog() {
        BusinessException ex = catchThrowableOfType(
                () -> service.exportReport(tenantId, userId, new ExportReportRequest("AUDIT_LOG", "CSV", null, false)),
                BusinessException.class);
        assertThat(ex.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(ex.getCode()).isEqualTo("PERSONAL_DATA_CONFIRMATION_REQUIRED");

        mockSingleResult("SELECT count(l) FROM Lead l", Long.class, 1L);
        mockQuery("SELECT c FROM Conversation c", Conversation.class, List.of());
        mockQuery("SELECT l FROM Lead l", Lead.class, List.of());
        mockQuery("SELECT d FROM Deal d", Deal.class, List.of());

        byte[] csv = service.exportReport(
                tenantId,
                userId,
                new ExportReportRequest("FUNNEL", "CSV", Map.of("from", "2026-11-20", "to", "2026-11-23"), true));

        String text = new String(csv, StandardCharsets.UTF_8);
        assertThat(text).startsWith("\uFEFFNgay,Nguon Lead,");
        verify(audit).recordUserAction(eq(tenantId), eq(userId), eq("REPORT_EXPORTED"), eq("REPORT"), isNull(), any());
    }

    // ── mock helpers ──────────────────────────────────────────────────────────

    @SuppressWarnings("unchecked")
    private <T> void mockQuery(String jpqlPrefix, Class<T> type, List<T> result) {
        TypedQuery<T> q = mock(TypedQuery.class);
        lenient().when(em.createQuery(org.mockito.ArgumentMatchers.startsWith(jpqlPrefix), eq(type))).thenReturn(q);
        lenient().when(q.setParameter(anyString(), any())).thenReturn(q);
        lenient().when(q.getResultList()).thenReturn(result);
    }

    @SuppressWarnings("unchecked")
    private <T> void mockSingleResult(String jpqlPrefix, Class<T> type, T result) {
        TypedQuery<T> q = mock(TypedQuery.class);
        lenient().when(em.createQuery(org.mockito.ArgumentMatchers.startsWith(jpqlPrefix), eq(type))).thenReturn(q);
        lenient().when(q.setParameter(anyString(), any())).thenReturn(q);
        lenient().when(q.getSingleResult()).thenReturn(result);
    }

    @SuppressWarnings("unchecked")
    private void mockMessagesCount(long inbound, long outbound) {
        TypedQuery<Long> q = mock(TypedQuery.class);
        lenient().when(em.createQuery(org.mockito.ArgumentMatchers.startsWith("SELECT count(m) FROM Message m"), eq(Long.class)))
                .thenReturn(q);
        lenient().when(q.setParameter(anyString(), any())).thenReturn(q);
        lenient().when(q.getSingleResult()).thenReturn(inbound, outbound);
    }
}
