package com.thesis.crm.platform.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.thesis.crm.common.exception.AppException;
import com.thesis.crm.config.PaymentProperties;
import com.thesis.crm.platform.dto.request.CreatePaymentOrderRequest;
import com.thesis.crm.platform.dto.request.SepayWebhookRequest;
import com.thesis.crm.platform.dto.response.PaymentOrderResponse;
import com.thesis.crm.platform.entity.PaymentTransaction;
import com.thesis.crm.platform.entity.SubscriptionPlan;
import com.thesis.crm.platform.repository.PaymentTransactionRepository;
import com.thesis.crm.platform.repository.SubscriptionPlanRepository;
import com.thesis.crm.platform.service.impl.PaymentServiceImpl;
import com.thesis.crm.security.TenantTransactionScope;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    @Mock private PaymentTransactionRepository paymentRepo;
    @Mock private SubscriptionPlanRepository planRepo;
    @Mock private SubscriptionService subscriptionService;
    @Mock private TenantTransactionScope tenantTransactionScope;
    @Mock private PlatformTransactionManager transactionManager;

    private PaymentProperties props;
    private PaymentServiceImpl service;

    private final UUID tenantId = UUID.randomUUID();
    private final UUID userId = UUID.randomUUID();
    private final UUID planId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        props = new PaymentProperties();
        props.setBankCode("MB");
        props.setAccountNumber("0123456789");
        props.setAccountName("AI CRM TEST");
        props.setSepayApiKey("secret-sepay-key");
        props.setAllowDevSimulate(true);

        lenient().when(transactionManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        service = new PaymentServiceImpl(
                paymentRepo, planRepo, subscriptionService, props,
                tenantTransactionScope, transactionManager, new ObjectMapper());
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private void mockTenantAdminAuth() {
        Jwt jwt = Jwt.withTokenValue("tok")
                .header("alg", "RS256")
                .subject(userId.toString())
                .claim("tenant_id", tenantId.toString())
                .claim("role", "TENANT_ADMIN")
                .build();
        var auth = new UsernamePasswordAuthenticationToken(
                jwt, "tok", List.of(new SimpleGrantedAuthority("ROLE_TENANT_ADMIN")));
        SecurityContextHolder.getContext().setAuthentication(auth);
    }

    @Test
    void createOrder_generatesVietQrAndPendingTransaction() {
        mockTenantAdminAuth();
        SubscriptionPlan plan = new SubscriptionPlan();
        plan.setId(planId);
        plan.setCode("GROWTH");
        plan.setName("Tăng trưởng");
        plan.setMonthlyPriceVnd(BigDecimal.valueOf(790_000L));

        when(planRepo.findByCode("GROWTH")).thenReturn(Optional.of(plan));
        when(paymentRepo.save(any())).thenAnswer(inv -> {
            PaymentTransaction tx = inv.getArgument(0);
            tx.setId(UUID.randomUUID());
            return tx;
        });

        PaymentOrderResponse res = service.createOrder(new CreatePaymentOrderRequest("GROWTH"));

        assertEquals("PENDING", res.status());
        assertEquals(790_000L, res.amountVnd());
        assertTrue(res.orderCode().startsWith("CRM"));
        assertEquals(13, res.orderCode().length());
        assertTrue(res.qrUrl().contains("https://img.vietqr.io/image/MB-0123456789-compact2.png"));
        assertTrue(res.qrUrl().contains("amount=790000"));
        assertTrue(res.qrUrl().contains("addInfo=" + res.orderCode()));
    }

    @Test
    void simulatePaid_marksPaidAndActivatesPlan() {
        mockTenantAdminAuth();
        UUID orderId = UUID.randomUUID();
        PaymentTransaction tx = new PaymentTransaction();
        tx.setId(orderId);
        tx.setTenantId(tenantId);
        tx.setUserId(userId);
        tx.setPlanId(planId);
        tx.setPlanCode("PRO");
        tx.setOrderCode("CRMABCDEF1234");
        tx.setAmountVnd(1_990_000L);
        tx.setStatus("PENDING");
        tx.setExpiresAt(Instant.now().plus(10, ChronoUnit.MINUTES));

        when(paymentRepo.findByIdAndTenantId(orderId, tenantId)).thenReturn(Optional.of(tx));
        when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(planRepo.findById(planId)).thenReturn(Optional.empty());

        PaymentOrderResponse res = service.simulatePaid(orderId);

        assertEquals("PAID", res.status());
        assertNotNull(res.paidAt());
        verify(subscriptionService).activatePaidPlan(tenantId, planId, userId);
    }

    @Test
    void handleSepayWebhook_rejectsWrongApiKey() {
        assertThrows(AppException.class, () ->
                service.handleSepayWebhook("Apikey wrong", new SepayWebhookRequest(
                        1L, "MB", null, "0123456789", null, null, "CRM1234567890", "in", 790_000L, 0L, "FT1", null)));
    }

    @Test
    void handleSepayWebhook_ignoresOutgoingTransfer() {
        Map<String, Object> res = service.handleSepayWebhook("Apikey secret-sepay-key",
                new SepayWebhookRequest(1L, "MB", null, "0123456789", null, null, "CRM1234567890", "out", 790_000L, 0L, "FT1", null));
        assertEquals(true, res.get("ignored"));
        assertEquals("not_incoming", res.get("reason"));
    }

    @Test
    void handleSepayWebhook_activatesPlanOnValidIncomingTransfer() {
        PaymentTransaction tx = new PaymentTransaction();
        tx.setId(UUID.randomUUID());
        tx.setTenantId(tenantId);
        tx.setUserId(userId);
        tx.setPlanId(planId);
        tx.setPlanCode("GROWTH");
        tx.setOrderCode("CRMABCDEF1234");
        tx.setAmountVnd(790_000L);
        tx.setStatus("PENDING");
        tx.setExpiresAt(Instant.now().plus(10, ChronoUnit.MINUTES));

        when(paymentRepo.findTenantIdByOrderCode("CRMABCDEF1234")).thenReturn(tenantId);
        when(paymentRepo.existsBySepayTransactionId("999")).thenReturn(false);
        when(paymentRepo.findByOrderCode("CRMABCDEF1234")).thenReturn(Optional.of(tx));
        when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Map<String, Object> res = service.handleSepayWebhook("Apikey secret-sepay-key",
                new SepayWebhookRequest(999L, "MB", "2026-12-04 23:20:00", "0123456789", null,
                        null, "CHUYEN KHOAN CRMABCDEF1234", "in", 790_000L, 1_000_000L, "FT999", null));

        assertEquals(true, res.get("success"));
        assertEquals("PAID", res.get("status"));
        assertEquals("PAID", tx.getStatus());
        // Ngu canh tenant dat TRONG transaction (set_config muc transaction) nen tu het hieu luc
        // khi commit — khong con clear...() nao de kiem. Ban cu xoa ngay trong lambda, TRUOC luc
        // commit, nen flush `usage_records` o commit bi platform.current_tenant() nem loi va
        // webhook tra HTTP 500 du khach da chuyen du tien.
        verify(tenantTransactionScope).apply(tenantId);
        verify(subscriptionService).activatePaidPlan(tenantId, planId, userId);
    }
}
