package com.thesis.crm.platform.service;

import com.thesis.crm.common.exception.AppException;
import com.thesis.crm.common.response.PageResponse;
import com.thesis.crm.platform.dto.AdminTransactionDtos.AdminTransactionItem;
import com.thesis.crm.platform.dto.AdminTransactionDtos.AdminTransactionSummary;
import com.thesis.crm.platform.entity.PaymentTransaction;
import com.thesis.crm.platform.entity.SubscriptionPlan;
import com.thesis.crm.platform.entity.Tenant;
import com.thesis.crm.platform.entity.TenantSubscription;
import com.thesis.crm.platform.repository.PaymentTransactionRepository;
import com.thesis.crm.platform.repository.SubscriptionPlanRepository;
import com.thesis.crm.platform.repository.TenantRepository;
import com.thesis.crm.platform.repository.TenantSubscriptionRepository;
import com.thesis.crm.security.TenantContextExecutor;
import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminTransactionService {

    private static final Logger log = LoggerFactory.getLogger(AdminTransactionService.class);

    private final PaymentTransactionRepository txRepository;
    private final TenantRepository tenantRepository;
    private final TenantSubscriptionRepository subscriptionRepository;
    private final SubscriptionPlanRepository planRepository;
    private final TenantContextExecutor tenantContextExecutor;
    private final SubscriptionService subscriptionService;
    private final EntityManager em;

    public AdminTransactionService(
            PaymentTransactionRepository txRepository,
            TenantRepository tenantRepository,
            TenantSubscriptionRepository subscriptionRepository,
            SubscriptionPlanRepository planRepository,
            TenantContextExecutor tenantContextExecutor,
            SubscriptionService subscriptionService,
            EntityManager em) {
        this.txRepository = txRepository;
        this.tenantRepository = tenantRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.planRepository = planRepository;
        this.tenantContextExecutor = tenantContextExecutor;
        this.subscriptionService = subscriptionService;
        this.em = em;
    }

    @Transactional(readOnly = true)
    public AdminTransactionSummary danhSach(String q, String status, int page, int size) {
        tenantContextExecutor.setPlatformAdminContext();

        Map<UUID, String> tenantNames = new HashMap<>();
        tenantRepository.findAll().forEach(t -> tenantNames.put(t.getId(), t.getName()));

        String normQ = q == null ? "" : q.trim().toLowerCase();
        String normStatus = status == null ? "" : status.trim().toUpperCase();

        // Luong giao dich admin co han → loc trong bo nho an toan.
        TypedQuery<PaymentTransaction> query = em.createQuery(
                "SELECT p FROM PaymentTransaction p ORDER BY p.createdAt DESC",
                PaymentTransaction.class);
        List<PaymentTransaction> all = query.getResultList();

        // Loc theo DUNG bo loc cua bang (trang thai + tim kiem) ROI MOI tinh the so. Truoc day the so
        // tinh tren TOAN BO giao dich nen so tren the lech voi bang moi khi nguoi dung loc/tim.
        List<PaymentTransaction> matched = all.stream()
                .filter(p -> normStatus.isEmpty() || normStatus.equalsIgnoreCase(p.getStatus()))
                .filter(p -> {
                    if (normQ.isEmpty()) {
                        return true;
                    }
                    String tName = tenantNames.getOrDefault(p.getTenantId(), "").toLowerCase();
                    return p.getOrderCode().toLowerCase().contains(normQ)
                            || p.getPlanCode().toLowerCase().contains(normQ)
                            || tName.contains(normQ);
                })
                .toList();

        long tongDaThuVnd = 0L;
        long soThanhCong = 0L;
        long soCho = 0L;
        for (PaymentTransaction p : matched) {
            if ("PAID".equals(p.getStatus())) {
                tongDaThuVnd += p.getAmountVnd();
                soThanhCong++;
            } else if ("PENDING".equals(p.getStatus())) {
                soCho++;
            }
        }

        List<AdminTransactionItem> items = matched.stream()
                .map(p -> toItem(p, tenantNames.getOrDefault(p.getTenantId(), "Không xác định")))
                .toList();

        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 100));
        int fromIdx = Math.min(safePage * safeSize, items.size());
        int toIdx = Math.min(fromIdx + safeSize, items.size());
        List<AdminTransactionItem> slice = items.subList(fromIdx, toIdx);

        return new AdminTransactionSummary(
                tongDaThuVnd,
                soThanhCong,
                soCho,
                PageResponse.of(slice, safePage, safeSize, items.size())
        );
    }

    @Transactional
    public AdminTransactionItem xacNhanThuCong(UUID id, String note) {
        tenantContextExecutor.setPlatformAdminContext();
        PaymentTransaction tx = txRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy giao dịch.", HttpStatus.NOT_FOUND));

        if ("PAID".equals(tx.getStatus())) {
            throw new AppException("Giao dịch này đã được xác nhận thanh toán trước đó.", HttpStatus.BAD_REQUEST);
        }
        if ("CANCELED".equals(tx.getStatus())) {
            throw new AppException("Không thể xác nhận giao dịch đã hủy.", HttpStatus.BAD_REQUEST);
        }

        Instant now = Instant.now();
        tx.setStatus("PAID");
        tx.setPaidAt(now);
        tx.setUpdatedAt(now);
        String refNote = (note != null && !note.isBlank()) ? note.trim() : "Đối soát thủ công bởi Super Admin";
        tx.setGatewayReference("ADMIN_CONFIRM: " + refNote);
        PaymentTransaction saved = txRepository.save(tx);

        // Kích hoạt gói cho tenant
        SubscriptionPlan plan = planRepository.findById(tx.getPlanId())
                .orElseThrow(() -> new AppException("Không tìm thấy gói dịch vụ của giao dịch.", HttpStatus.NOT_FOUND));
        TenantSubscription sub = subscriptionRepository.findFirstByTenantIdOrderByCreatedAtDesc(tx.getTenantId())
                .orElseGet(() -> {
                    TenantSubscription s = new TenantSubscription();
                    s.setTenantId(tx.getTenantId());
                    s.setCreatedAt(now);
                    return s;
                });
        sub.setPlanId(plan.getId());
        sub.setStatus("ACTIVE");
        sub.setPeriodStart(now);
        sub.setPeriodEnd(SubscriptionCycleService.hanChuKySau(now, SubscriptionCycleService.SO_THANG_MOT_CHU_KY));
        sub.setCanceledAt(null);
        sub.setScheduledPlanId(null);
        sub.setScheduledEffectiveAt(null);
        sub.setUpdatedAt(now);
        TenantSubscription savedSub = subscriptionRepository.save(sub);

        // Dong bo han muc theo goi moi — neu thieu, khach da tra tien van bi chan o han muc goi cu/trial
        // (duong SePay that lam buoc nay o SubscriptionServiceImpl.activatePaidPlan).
        subscriptionService.dongBoHanMucTheoGoi(tx.getTenantId(), savedSub.getId(), plan.getId());

        Tenant tenant = tenantRepository.findById(tx.getTenantId())
                .orElseThrow(() -> new AppException("Không tìm thấy doanh nghiệp.", HttpStatus.NOT_FOUND));
        tenant.setStatus("ACTIVE");
        tenant.setSuspendedReason(null);
        tenant.setSuspendedAt(null);
        tenant.setUpdatedAt(now);
        tenantRepository.save(tenant);

        log.info("✅ [PLATFORM ADMIN] Xác nhận giao dịch thủ công: order={} | tenant={} | plan={}",
                saved.getOrderCode(), tenant.getName(), plan.getCode());

        return toItem(saved, tenant.getName());
    }

    @Transactional
    public AdminTransactionItem huyGiaoDich(UUID id) {
        tenantContextExecutor.setPlatformAdminContext();
        PaymentTransaction tx = txRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy giao dịch.", HttpStatus.NOT_FOUND));

        if (!"PENDING".equals(tx.getStatus())) {
            throw new AppException("Chỉ có thể hủy giao dịch đang ở trạng thái chờ.", HttpStatus.BAD_REQUEST);
        }

        tx.setStatus("CANCELED");
        tx.setUpdatedAt(Instant.now());
        PaymentTransaction saved = txRepository.save(tx);

        String tenantName = tenantRepository.findById(tx.getTenantId())
                .map(Tenant::getName)
                .orElse("Không xác định");
        return toItem(saved, tenantName);
    }

    private AdminTransactionItem toItem(PaymentTransaction p, String tenantName) {
        return new AdminTransactionItem(
                p.getId(),
                p.getTenantId(),
                tenantName,
                p.getOrderCode(),
                p.getPlanCode(),
                p.getAmountVnd(),
                p.getStatus(),
                p.getProvider(),
                p.getBankCode(),
                p.getGatewayReference(),
                p.getExpiresAt(),
                p.getPaidAt(),
                p.getCreatedAt()
        );
    }
}
