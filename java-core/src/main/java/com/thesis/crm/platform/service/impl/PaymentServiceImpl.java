package com.thesis.crm.platform.service.impl;

import com.fasterxml.jackson.core.JsonProcessingException;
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
import com.thesis.crm.platform.service.PaymentService;
import com.thesis.crm.platform.service.SubscriptionService;
import com.thesis.crm.security.CurrentActor;
import com.thesis.crm.security.SecurityUtils;
import com.thesis.crm.security.TenantTransactionScope;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;

@Service
public class PaymentServiceImpl implements PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentServiceImpl.class);
    private static final String ORDER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final Pattern ORDER_CODE_PATTERN = Pattern.compile("(?i)(CRM[A-Z0-9]{10})");
    private static final SecureRandom RANDOM = new SecureRandom();

    private final PaymentTransactionRepository paymentTransactionRepository;
    private final SubscriptionPlanRepository subscriptionPlanRepository;
    private final SubscriptionService subscriptionService;
    private final PaymentProperties paymentProperties;
    private final TenantTransactionScope tenantTransactionScope;
    private final TransactionTemplate transactionTemplate;
    private final ObjectMapper objectMapper;

    public PaymentServiceImpl(
            PaymentTransactionRepository paymentTransactionRepository,
            SubscriptionPlanRepository subscriptionPlanRepository,
            SubscriptionService subscriptionService,
            PaymentProperties paymentProperties,
            TenantTransactionScope tenantTransactionScope,
            PlatformTransactionManager transactionManager,
            ObjectMapper objectMapper) {
        this.paymentTransactionRepository = paymentTransactionRepository;
        this.subscriptionPlanRepository = subscriptionPlanRepository;
        this.subscriptionService = subscriptionService;
        this.paymentProperties = paymentProperties;
        this.tenantTransactionScope = tenantTransactionScope;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.objectMapper = objectMapper;
    }

    @Override
    @Transactional
    public PaymentOrderResponse createOrder(CreatePaymentOrderRequest request) {
        if (!SecurityUtils.isTenantAdmin()) {
            throw new AppException("Chỉ quản trị viên doanh nghiệp mới có quyền thanh toán gói dịch vụ.", HttpStatus.FORBIDDEN);
        }

        UUID tenantId = requireCurrentTenantId();
        tenantTransactionScope.apply(tenantId);
        UUID userId = SecurityUtils.getCurrentUserId();
        String targetCode = request.planCode() == null ? "" : request.planCode().trim().toUpperCase(Locale.ROOT);

        SubscriptionPlan plan = subscriptionPlanRepository.findByCode(targetCode)
                .orElseThrow(() -> new AppException("Mã gói dịch vụ không tồn tại: " + targetCode, HttpStatus.BAD_REQUEST));

        long amountVnd = plan.getMonthlyPriceVnd() == null ? 0L : plan.getMonthlyPriceVnd().longValue();
        if (amountVnd <= 0) {
            throw new AppException("Gói miễn phí không cần tạo đơn thanh toán.", HttpStatus.BAD_REQUEST);
        }

        String orderCode = generateUniqueOrderCode();
        String qrUrl = buildVietQrUrl(
                paymentProperties.getBankCode(),
                paymentProperties.getAccountNumber(),
                paymentProperties.getQrTemplate(),
                amountVnd,
                orderCode,
                paymentProperties.getAccountName()
        );

        Instant now = Instant.now();
        int ttlMinutes = Math.max(1, paymentProperties.getOrderTtlMinutes());

        PaymentTransaction tx = new PaymentTransaction();
        tx.setTenantId(tenantId);
        tx.setUserId(userId);
        tx.setPlanId(plan.getId());
        tx.setPlanCode(plan.getCode());
        tx.setOrderCode(orderCode);
        tx.setAmountVnd(amountVnd);
        tx.setStatus("PENDING");
        tx.setProvider("VIETQR_SEPAY");
        tx.setBankCode(paymentProperties.getBankCode());
        tx.setAccountNumber(paymentProperties.getAccountNumber());
        tx.setAccountName(paymentProperties.getAccountName());
        tx.setQrUrl(qrUrl);
        tx.setExpiresAt(now.plus(Duration.ofMinutes(ttlMinutes)));
        tx.setCreatedAt(now);
        tx.setUpdatedAt(now);

        PaymentTransaction saved = paymentTransactionRepository.save(tx);
        return toResponse(saved, plan.getName());
    }

    @Override
    @Transactional
    public PaymentOrderResponse getOrder(UUID orderId) {
        UUID tenantId = requireCurrentTenantId();
        tenantTransactionScope.apply(tenantId);
        PaymentTransaction tx = paymentTransactionRepository.findByIdAndTenantId(orderId, tenantId)
                .orElseThrow(() -> new AppException("Không tìm thấy đơn thanh toán.", HttpStatus.NOT_FOUND));
        expireIfNeeded(tx);
        return toResponse(tx, resolvePlanName(tx));
    }

    @Override
    @Transactional
    public List<PaymentOrderResponse> listOrders() {
        UUID tenantId = requireCurrentTenantId();
        tenantTransactionScope.apply(tenantId);
        List<PaymentTransaction> list = paymentTransactionRepository.findTop50ByTenantIdOrderByCreatedAtDesc(tenantId);
        list.forEach(this::expireIfNeeded);
        return list.stream().map(tx -> toResponse(tx, resolvePlanName(tx))).toList();
    }

    @Override
    @Transactional
    public PaymentOrderResponse cancelOrder(UUID orderId) {
        if (!SecurityUtils.isTenantAdmin()) {
            throw new AppException("Chỉ quản trị viên doanh nghiệp mới có quyền huỷ đơn thanh toán.", HttpStatus.FORBIDDEN);
        }
        UUID tenantId = requireCurrentTenantId();
        tenantTransactionScope.apply(tenantId);
        PaymentTransaction tx = paymentTransactionRepository.findByIdAndTenantId(orderId, tenantId)
                .orElseThrow(() -> new AppException("Không tìm thấy đơn thanh toán.", HttpStatus.NOT_FOUND));

        expireIfNeeded(tx);
        if ("PENDING".equals(tx.getStatus())) {
            tx.setStatus("CANCELED");
            tx.setUpdatedAt(Instant.now());
            tx = paymentTransactionRepository.save(tx);
        }
        return toResponse(tx, resolvePlanName(tx));
    }

    @Override
    @Transactional
    public PaymentOrderResponse simulatePaid(UUID orderId) {
        if (!SecurityUtils.isTenantAdmin()) {
            throw new AppException("Chỉ quản trị viên doanh nghiệp mới có quyền xác nhận thanh toán.", HttpStatus.FORBIDDEN);
        }
        if (!paymentProperties.isAllowDevSimulate()) {
            throw new AppException("Chức năng mô phỏng thanh toán đã tắt ở môi trường này.", HttpStatus.FORBIDDEN);
        }

        UUID tenantId = requireCurrentTenantId();
        tenantTransactionScope.apply(tenantId);
        UUID userId = SecurityUtils.getCurrentUserId();
        PaymentTransaction tx = paymentTransactionRepository.findByIdAndTenantId(orderId, tenantId)
                .orElseThrow(() -> new AppException("Không tìm thấy đơn thanh toán.", HttpStatus.NOT_FOUND));

        if ("PAID".equals(tx.getStatus())) {
            return toResponse(tx, resolvePlanName(tx));
        }

        expireIfNeeded(tx);
        if (!"PENDING".equals(tx.getStatus())) {
            throw new AppException("Đơn thanh toán không còn ở trạng thái chờ (" + tx.getStatus() + ").", HttpStatus.CONFLICT);
        }

        Instant now = Instant.now();
        tx.setStatus("PAID");
        tx.setPaidAt(now);
        tx.setGatewayReference("DEV-SIM-" + tx.getOrderCode());
        tx.setUpdatedAt(now);
        tx = paymentTransactionRepository.save(tx);

        subscriptionService.activatePaidPlan(tenantId, tx.getPlanId(), userId != null ? userId : tx.getUserId());
        log.info("Mô phỏng thanh toán thành công đơn {} cho tenantId={}, plan={}", tx.getOrderCode(), tenantId, tx.getPlanCode());
        return toResponse(tx, resolvePlanName(tx));
    }

    @Override
    public Map<String, Object> handleSepayWebhook(String authorizationHeader, SepayWebhookRequest payload) {
        verifySepayApiKey(authorizationHeader);

        if (payload == null || !"in".equalsIgnoreCase(payload.transferType())) {
            return Map.of("success", true, "ignored", true, "reason", "not_incoming");
        }

        String orderCode = extractOrderCode(payload);
        if (orderCode == null) {
            return Map.of("success", true, "ignored", true, "reason", "no_order_code");
        }

        UUID tenantId = paymentTransactionRepository.findTenantIdByOrderCode(orderCode);
        if (tenantId == null) {
            return Map.of("success", true, "ignored", true, "reason", "order_not_found");
        }

        // Dat ngu canh tenant TRONG transaction, khong phai o muc phien.
        //
        // Vi sao doi (do duoc 06/12/2026): ban cu goi setTenantContext() roi clearTenantContext()
        // trong `finally` NGAY BEN TRONG lambda. Nhung transactionTemplate.execute() commit SAU KHI
        // lambda tra ve, con Hibernate chi day cac ban ghi dang cho xuong DB o luc commit do. Nen
        // thu tu that la: xoa app.tenant_id -> commit -> flush `usage_records` -> platform
        // .current_tenant() NEM LOI -> HTTP 500.
        //
        // Hau qua dung o nhanh quan trong nhat: khach chuyen DU tien, don ket o PENDING, goi khong
        // bao gio duoc kich hoat. Nhanh thieu tien thi lai chay dung, vi no tra ve som nen khong co
        // gi phai flush — tuc loi nay an minh truoc moi bai kiem chi thu duong that bai.
        //
        // TenantTransactionScope dung set_config(..., true) — transaction-local, tu het hieu luc
        // khi commit xong, nen KHONG con gi phai xoa tay. Quan trong voi webhook hon moi cho khac:
        // request nay di qua chuoi filter CONG KHAI (SecurityConfig thu tu 1), noi khong co
        // TenantRlsFilter, nen khong he co lop don dep nao o cuoi request.
        return transactionTemplate.execute(status -> {
            tenantTransactionScope.apply(tenantId);
            if (payload.id() != null
                    && paymentTransactionRepository.existsBySepayTransactionId(String.valueOf(payload.id()))) {
                return Map.of("success", true, "duplicate", true, "orderCode", orderCode);
            }

            PaymentTransaction tx = paymentTransactionRepository.findByOrderCode(orderCode).orElse(null);
            if (tx == null) {
                return Map.of("success", true, "ignored", true, "reason", "order_not_found");
            }
            if ("PAID".equals(tx.getStatus())) {
                return Map.of("success", true, "duplicate", true, "orderCode", orderCode);
            }
            if (payload.transferAmount() == null || payload.transferAmount() < tx.getAmountVnd()) {
                log.warn("Webhook SePay thiếu tiền cho đơn {}: nhận {}, cần {}",
                        orderCode, payload.transferAmount(), tx.getAmountVnd());
                return Map.of("success", false, "reason", "insufficient_amount", "orderCode", orderCode);
            }

            Instant now = Instant.now();
            tx.setStatus("PAID");
            tx.setPaidAt(now);
            if (payload.id() != null) {
                tx.setSepayTransactionId(String.valueOf(payload.id()));
            }
            tx.setGatewayReference(payload.referenceCode());
            tx.setRawWebhook(serializeWebhook(payload));
            tx.setUpdatedAt(now);
            paymentTransactionRepository.save(tx);

            subscriptionService.activatePaidPlan(tenantId, tx.getPlanId(), tx.getUserId());
            log.info("Webhook SePay xác nhận thanh toán đơn {} ({} VND) cho tenantId={}",
                    orderCode, payload.transferAmount(), tenantId);
            return Map.of("success", true, "orderCode", orderCode, "status", "PAID");
        });
    }

    private void verifySepayApiKey(String authorizationHeader) {
        String configuredKey = paymentProperties.getSepayApiKey();
        if (!StringUtils.hasText(configuredKey)) {
            if (!paymentProperties.isAllowDevSimulate()) {
                throw new AppException("Chưa cấu hình SePay webhook API key.", HttpStatus.UNAUTHORIZED);
            }
            return;
        }
        String expected = "Apikey " + configuredKey.trim();
        byte[] expectedBytes = expected.getBytes(StandardCharsets.UTF_8);
        byte[] actualBytes = (authorizationHeader == null ? "" : authorizationHeader.trim())
                .getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(expectedBytes, actualBytes)) {
            throw new AppException("SePay API key không hợp lệ.", HttpStatus.UNAUTHORIZED);
        }
    }

    private String extractOrderCode(SepayWebhookRequest payload) {
        for (String candidate : new String[] { payload.code(), payload.content(), payload.description() }) {
            if (!StringUtils.hasText(candidate)) {
                continue;
            }
            Matcher matcher = ORDER_CODE_PATTERN.matcher(candidate);
            if (matcher.find()) {
                return matcher.group(1).toUpperCase(Locale.ROOT);
            }
        }
        return null;
    }

    private void expireIfNeeded(PaymentTransaction tx) {
        if ("PENDING".equals(tx.getStatus()) && tx.getExpiresAt().isBefore(Instant.now())) {
            tx.setStatus("EXPIRED");
            tx.setUpdatedAt(Instant.now());
            paymentTransactionRepository.save(tx);
        }
    }

    private String resolvePlanName(PaymentTransaction tx) {
        if (tx.getPlan() != null) {
            return tx.getPlan().getName();
        }
        return subscriptionPlanRepository.findById(tx.getPlanId())
                .map(SubscriptionPlan::getName)
                .orElse(tx.getPlanCode());
    }

    private String generateUniqueOrderCode() {
        StringBuilder sb = new StringBuilder("CRM");
        for (int i = 0; i < 10; i++) {
            sb.append(ORDER_ALPHABET.charAt(RANDOM.nextInt(ORDER_ALPHABET.length())));
        }
        return sb.toString();
    }

    private static String buildVietQrUrl(
            String bankCode,
            String accountNumber,
            String template,
            long amountVnd,
            String orderCode,
            String accountName) {
        String encodedInfo = URLEncoder.encode(orderCode, StandardCharsets.UTF_8);
        String encodedName = URLEncoder.encode(accountName, StandardCharsets.UTF_8);
        return String.format(
                "https://img.vietqr.io/image/%s-%s-%s.png?amount=%d&addInfo=%s&accountName=%s",
                bankCode.trim(),
                accountNumber.trim(),
                template.trim(),
                amountVnd,
                encodedInfo,
                encodedName
        );
    }

    private String serializeWebhook(SepayWebhookRequest payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException e) {
            return null;
        }
    }

    private UUID requireCurrentTenantId() {
        // Dung chung logic voi CurrentActor: da dang nhap ma thieu tenant => 403, chua dang nhap => 401.
        return CurrentActor.requireTenantId();
    }

    private PaymentOrderResponse toResponse(PaymentTransaction tx, String planName) {
        return new PaymentOrderResponse(
                tx.getId(),
                tx.getOrderCode(),
                tx.getPlanCode(),
                planName,
                tx.getAmountVnd(),
                tx.getStatus(),
                tx.getBankCode(),
                tx.getAccountNumber(),
                tx.getAccountName(),
                tx.getOrderCode(),
                tx.getQrUrl(),
                tx.getExpiresAt().toString(),
                tx.getPaidAt() != null ? tx.getPaidAt().toString() : null,
                tx.getCreatedAt().toString(),
                paymentProperties.isAllowDevSimulate()
        );
    }
}
