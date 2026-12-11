package com.thesis.crm.platform.service;

import com.thesis.crm.common.exception.AppException;
import com.thesis.crm.common.response.PageResponse;
import com.thesis.crm.platform.dto.TenantAdminDto;
import com.thesis.crm.platform.dto.TenantDetailAdminDto;
import com.thesis.crm.platform.entity.PaymentTransaction;
import com.thesis.crm.platform.entity.SubscriptionPlan;
import com.thesis.crm.platform.entity.Tenant;
import com.thesis.crm.platform.entity.TenantSubscription;
import com.thesis.crm.platform.entity.UsageRecord;
import com.thesis.crm.platform.entity.User;
import com.thesis.crm.platform.repository.*;
import com.thesis.crm.security.TenantContextExecutor;
import jakarta.persistence.EntityManager;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
public class AdminTenantService {

    private static final Logger log = LoggerFactory.getLogger(AdminTenantService.class);

    private final TenantRepository tenantRepository;
    private final TenantSubscriptionRepository subscriptionRepository;
    private final SubscriptionPlanRepository planRepository;
    private final UserRepository userRepository;
    private final UsageRecordRepository usageRecordRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final TenantContextExecutor tenantContextExecutor;
    private final SubscriptionService subscriptionService;
    private final EntityManager em;

    public AdminTenantService(
            TenantRepository tenantRepository,
            TenantSubscriptionRepository subscriptionRepository,
            SubscriptionPlanRepository planRepository,
            UserRepository userRepository,
            UsageRecordRepository usageRecordRepository,
            PaymentTransactionRepository paymentTransactionRepository,
            TenantContextExecutor tenantContextExecutor,
            SubscriptionService subscriptionService,
            EntityManager em
    ) {
        this.tenantRepository = tenantRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.planRepository = planRepository;
        this.userRepository = userRepository;
        this.usageRecordRepository = usageRecordRepository;
        this.paymentTransactionRepository = paymentTransactionRepository;
        this.tenantContextExecutor = tenantContextExecutor;
        this.subscriptionService = subscriptionService;
        this.em = em;
    }

    @Transactional(readOnly = true)
    public PageResponse<TenantAdminDto> layDanhSachDoanhNghiep(
            String q,
            String status,
            String planCode,
            int page,
            int size
    ) {
        tenantContextExecutor.setPlatformAdminContext();
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.max(1, size), Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Tenant> tenantsPage = tenantRepository.searchTenants(q, status, pageable);

        List<TenantAdminDto> items = new ArrayList<>();
        for (Tenant t : tenantsPage.getContent()) {
            TenantAdminDto dto = toTenantAdminDto(t);
            if (planCode == null || planCode.isBlank() || planCode.equalsIgnoreCase(dto.planCode())) {
                items.add(dto);
            }
        }

        return PageResponse.of(items, tenantsPage.getNumber(), tenantsPage.getSize(), tenantsPage.getTotalElements());
    }

    @Transactional
    public TenantAdminDto dinhChiDoanhNghiep(UUID tenantId, String reason) {
        tenantContextExecutor.setPlatformAdminContext();
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new AppException("Không tìm thấy doanh nghiệp.", HttpStatus.NOT_FOUND));

        tenant.setStatus("SUSPENDED");
        tenant.setSuspendedReason(reason != null ? reason.trim() : "Đình chỉ theo quyết định của quản trị viên nền tảng");
        tenant.setSuspendedAt(Instant.now());
        tenant.setUpdatedAt(Instant.now());

        Tenant saved = tenantRepository.save(tenant);
        log.warn("🚨 [PLATFORM ADMIN] Đã đình chỉ doanh nghiệp: id={} | name={} | reason={}",
                tenantId, saved.getName(), reason);

        return toTenantAdminDto(saved);
    }

    @Transactional
    public TenantAdminDto kichHoatDoanhNghiep(UUID tenantId) {
        tenantContextExecutor.setPlatformAdminContext();
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new AppException("Không tìm thấy doanh nghiệp.", HttpStatus.NOT_FOUND));

        tenant.setStatus("ACTIVE");
        tenant.setSuspendedReason(null);
        tenant.setSuspendedAt(null);
        tenant.setUpdatedAt(Instant.now());

        Tenant saved = tenantRepository.save(tenant);
        log.info("✅ [PLATFORM ADMIN] Đã kích hoạt lại doanh nghiệp: id={} | name={}",
                tenantId, saved.getName());

        return toTenantAdminDto(saved);
    }

    @Transactional(readOnly = true)
    public TenantDetailAdminDto layChiTietDoanhNghiep(UUID tenantId) {
        tenantContextExecutor.setPlatformAdminContext();
        Tenant t = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new AppException("Không tìm thấy doanh nghiệp.", HttpStatus.NOT_FOUND));

        Optional<TenantSubscription> subOpt = subscriptionRepository.findFirstByTenantIdOrderByCreatedAtDesc(t.getId());
        String planCode = "TRIAL";
        String planName = "Dùng thử 14 ngày";
        String subStatus = t.getStatus();
        Instant periodStart = t.getCreatedAt();
        Instant periodEnd = null;
        boolean autoRenew = false;
        int maxUsers = 3;
        int conversationQuota = 500;
        long aiTokenQuota = 500_000L;
        int maxDocuments = 10;
        long conversationCount = 0L;
        long tokenUsed = 0L;
        long documentCount = 0L;

        if (subOpt.isPresent()) {
            TenantSubscription sub = subOpt.get();
            subStatus = sub.getStatus();
            periodStart = sub.getPeriodStart();
            periodEnd = sub.getPeriodEnd();
            autoRenew = sub.isAutoRenew();

            Optional<SubscriptionPlan> planOpt = planRepository.findById(sub.getPlanId());
            if (planOpt.isPresent()) {
                SubscriptionPlan p = planOpt.get();
                planCode = p.getCode();
                planName = p.getName();
                maxUsers = p.getMaxUsers();
                conversationQuota = p.getConversationQuota();
                aiTokenQuota = p.getAiTokenQuota();
                maxDocuments = p.getMaxDocuments();
            }

            tokenUsed = usageRecordRepository.findBySubscriptionIdAndMetric(sub.getId(), "AI_TOKEN")
                    .map(UsageRecord::getUsedValue)
                    .orElse(0L);
            conversationCount = usageRecordRepository.findBySubscriptionIdAndMetric(sub.getId(), "CONVERSATION")
                    .map(UsageRecord::getUsedValue)
                    .orElse(0L);
            documentCount = usageRecordRepository.findBySubscriptionIdAndMetric(sub.getId(), "DOCUMENT")
                    .map(UsageRecord::getUsedValue)
                    .orElse(0L);
        }

        long userCount = userRepository.countActiveUsersByTenantId(t.getId());

        List<TenantDetailAdminDto.MemberSummary> members = em.createQuery(
                        "SELECT u FROM User u WHERE u.tenantId = :tid AND u.deletedAt IS NULL ORDER BY u.createdAt ASC",
                        User.class)
                .setParameter("tid", t.getId())
                .setMaxResults(20)
                .getResultList().stream()
                .map(u -> new TenantDetailAdminDto.MemberSummary(
                        u.getId(), u.getFullName(), u.getEmail(), u.getStatus(), u.getLastLoginAt()))
                .toList();

        List<TenantDetailAdminDto.RecentTransaction> txs = paymentTransactionRepository
                .findTop50ByTenantIdOrderByCreatedAtDesc(t.getId()).stream()
                .limit(10)
                .map(tx -> new TenantDetailAdminDto.RecentTransaction(
                        tx.getId(), tx.getOrderCode(), tx.getPlanCode(), tx.getAmountVnd(),
                        tx.getStatus(), tx.getCreatedAt(), tx.getPaidAt()))
                .toList();

        return new TenantDetailAdminDto(
                t.getId(),
                t.getName(),
                t.getSlug(),
                t.getContactEmail(),
                t.getPhone(),
                t.getIndustry(),
                t.getStatus(),
                t.getSuspendedReason(),
                t.getSuspendedAt() != null ? t.getSuspendedAt().toString() : null,
                t.getCreatedAt(),
                planCode,
                planName,
                subStatus,
                periodStart,
                periodEnd,
                autoRenew,
                userCount,
                maxUsers,
                conversationCount,
                conversationQuota,
                tokenUsed,
                aiTokenQuota,
                documentCount,
                maxDocuments,
                members,
                txs
        );
    }

    @Transactional
    public TenantDetailAdminDto giaHanDungThu(UUID tenantId, int days) {
        tenantContextExecutor.setPlatformAdminContext();
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new AppException("Không tìm thấy doanh nghiệp.", HttpStatus.NOT_FOUND));
        TenantSubscription sub = subscriptionRepository.findFirstByTenantIdOrderByCreatedAtDesc(tenantId)
                .orElseThrow(() -> new AppException("Doanh nghiệp chưa có bản ghi thuê bao.", HttpStatus.BAD_REQUEST));

        Instant now = Instant.now();
        Instant base = (sub.getPeriodEnd() != null && sub.getPeriodEnd().isAfter(now)) ? sub.getPeriodEnd() : now;
        sub.setPeriodEnd(base.plus(Duration.ofDays(days)));
        if ("EXPIRED".equalsIgnoreCase(sub.getStatus())) {
            sub.setStatus("TRIALING");
        }
        sub.setUpdatedAt(now);
        subscriptionRepository.save(sub);

        if ("EXPIRED".equalsIgnoreCase(tenant.getStatus())) {
            tenant.setStatus("TRIAL");
        }
        tenant.setUpdatedAt(now);
        tenantRepository.save(tenant);

        log.info("⏳ [PLATFORM ADMIN] Gia hạn {} ngày cho doanh nghiệp: id={} | name={}",
                days, tenantId, tenant.getName());
        return layChiTietDoanhNghiep(tenantId);
    }

    @Transactional
    public TenantDetailAdminDto doiGoiDoanhNghiep(UUID tenantId, String planCode, int months) {
        tenantContextExecutor.setPlatformAdminContext();
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new AppException("Không tìm thấy doanh nghiệp.", HttpStatus.NOT_FOUND));

        String normCode = planCode == null ? "" : planCode.trim().toUpperCase(Locale.ROOT);
        SubscriptionPlan plan = planRepository.findByCode(normCode)
                .orElseThrow(() -> new AppException("Mã gói dịch vụ không tồn tại: " + normCode, HttpStatus.BAD_REQUEST));

        Instant now = Instant.now();
        TenantSubscription sub = subscriptionRepository.findFirstByTenantIdOrderByCreatedAtDesc(tenantId)
                .orElseGet(() -> {
                    TenantSubscription s = new TenantSubscription();
                    s.setTenantId(tenantId);
                    s.setCreatedAt(now);
                    return s;
                });

        sub.setPlanId(plan.getId());
        sub.setStatus("TRIAL".equalsIgnoreCase(plan.getCode()) ? "TRIALING" : "ACTIVE");
        sub.setPeriodStart(now);
        sub.setPeriodEnd(now.plus(Duration.ofDays(30L * months)));
        sub.setCanceledAt(null);
        sub.setScheduledPlanId(null);
        sub.setScheduledEffectiveAt(null);
        sub.setUpdatedAt(now);
        TenantSubscription savedSub = subscriptionRepository.save(sub);

        // Dong bo han muc theo goi moi — neu thieu, doi/nang goi khong co tac dung that: han muc
        // (so hoi thoai, token AI, tai lieu) van ket o goi cu.
        subscriptionService.dongBoHanMucTheoGoi(tenantId, savedSub.getId(), plan.getId());

        tenant.setStatus("TRIAL".equalsIgnoreCase(plan.getCode()) ? "TRIAL" : "ACTIVE");
        tenant.setSuspendedReason(null);
        tenant.setSuspendedAt(null);
        tenant.setUpdatedAt(now);
        tenantRepository.save(tenant);

        log.info("🔄 [PLATFORM ADMIN] Đổi gói doanh nghiệp: id={} | name={} | plan={} | months={}",
                tenantId, tenant.getName(), plan.getCode(), months);
        return layChiTietDoanhNghiep(tenantId);
    }

    private TenantAdminDto toTenantAdminDto(Tenant t) {
        Optional<TenantSubscription> subOpt = subscriptionRepository.findFirstByTenantIdOrderByCreatedAtDesc(t.getId());

        String planCode = "TRIAL";
        String planName = "Dùng thử 14 ngày";
        long tokenUsed = 0L;
        long conversationCount = 0L;

        if (subOpt.isPresent()) {
            TenantSubscription sub = subOpt.get();
            Optional<SubscriptionPlan> planOpt = planRepository.findById(sub.getPlanId());
            if (planOpt.isPresent()) {
                planCode = planOpt.get().getCode();
                planName = planOpt.get().getName();
            }

            tokenUsed = usageRecordRepository.findBySubscriptionIdAndMetric(sub.getId(), "AI_TOKEN")
                    .map(UsageRecord::getUsedValue)
                    .orElse(0L);

            conversationCount = usageRecordRepository.findBySubscriptionIdAndMetric(sub.getId(), "CONVERSATION")
                    .map(UsageRecord::getUsedValue)
                    .orElse(0L);
        }

        long userCount = Math.max(1L, userRepository.countActiveUsersByTenantId(t.getId()));

        return new TenantAdminDto(
                t.getId(),
                t.getName(),
                t.getSlug(),
                t.getContactEmail(),
                t.getPhone(),
                t.getIndustry(),
                t.getStatus(),
                t.getSuspendedReason(),
                t.getSuspendedAt() != null ? t.getSuspendedAt().toString() : null,
                planCode,
                planName,
                userCount,
                conversationCount,
                tokenUsed,
                t.getCreatedAt()
        );
    }
}
