package com.thesis.crm.platform.service;

import com.thesis.crm.common.exception.AppException;
import com.thesis.crm.platform.dto.AdminStatsDtos.CapNhatGoiRequest;
import com.thesis.crm.platform.dto.AdminStatsDtos.ChiSoNenTang;
import com.thesis.crm.platform.dto.AdminStatsDtos.GoiDichVuAdmin;
import org.springframework.http.HttpStatus;
import com.thesis.crm.platform.dto.AdminStatsDtos.LatCat;
import com.thesis.crm.platform.dto.AdminStatsDtos.PhanBoGoi;
import com.thesis.crm.platform.dto.AdminStatsDtos.PhanTichNenTang;
import com.thesis.crm.platform.dto.AdminStatsDtos.TaiNguyenAiTenant;
import com.thesis.crm.platform.dto.AdminStatsDtos.TangTruongThang;
import com.thesis.crm.platform.dto.AdminStatsDtos.ThongKeNenTang;
import com.thesis.crm.platform.dto.AdminStatsDtos.TokenTheoNgay;
import com.thesis.crm.security.TenantContextExecutor;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Số liệu toàn nền tảng cho Cổng Quản trị — gộp số của MỌI doanh nghiệp.
 *
 * <p>Vì phải đọc xuyên tenant, mỗi phương thức gọi
 * {@link TenantContextExecutor#setPlatformAdminContext()} ngay đầu giao dịch để chính sách RLS
 * cho phép. Không phương thức nào ghi dữ liệu.
 *
 * <p>Nguồn số: {@code platform.tenants}, {@code platform.tenant_subscriptions},
 * {@code platform.subscription_plans}, {@code platform.usage_records} và
 * {@code analytics.metrics_daily}. Chỉ số nào chưa có nguồn thì trả {@code null} —
 * tuyệt đối không ước lượng thay.
 */
@Service
public class AdminStatsService {

    /** Số tháng hiển thị trên biểu đồ tăng trưởng. */
    private static final int SO_THANG_TANG_TRUONG = 6;

    /** Khoảng mặc định của trang phân tích nền tảng, tính bằng ngày. */
    private static final int KHOANG_MAC_DINH = 30;

    private static final ZoneId MUI_GIO = ZoneId.of("Asia/Ho_Chi_Minh");

    private final EntityManager em;
    private final TenantContextExecutor tenantContextExecutor;

    public AdminStatsService(EntityManager em, TenantContextExecutor tenantContextExecutor) {
        this.em = em;
        this.tenantContextExecutor = tenantContextExecutor;
    }

    // ─── Tổng quan ───────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public ThongKeNenTang layTongQuan() {
        tenantContextExecutor.setPlatformAdminContext();

        Map<String, Long> theoTrangThai = new HashMap<>();
        em.createQuery("SELECT t.status, count(t) FROM Tenant t GROUP BY t.status", Object[].class)
                .getResultList()
                .forEach(r -> theoTrangThai.put((String) r[0], (Long) r[1]));
        long tong = theoTrangThai.values().stream().mapToLong(Long::longValue).sum();

        // Chi dem CHU KY MOI NHAT cua moi tenant — giong AdminTenantService dung
        // findFirstByTenantIdOrderByCreatedAtDesc. Khong co bo loc nay thi chu ky cu da het han
        // (canceledAt van NULL) bi dem lan nua: mot doanh nghiep nhieu chu ky bi dem nhieu lan,
        // phan bo goi phinh len vuot ca tong so doanh nghiep (do 23 > 15 ngay 06/12/2026).
        List<Object[]> goiDangDung = em.createQuery("""
                SELECT p.code, p.name, p.monthlyPriceVnd, count(s), t.status
                FROM TenantSubscription s, SubscriptionPlan p, Tenant t
                WHERE p.id = s.planId AND t.id = s.tenantId AND s.canceledAt IS NULL
                  AND s.createdAt = (SELECT max(s2.createdAt) FROM TenantSubscription s2
                                     WHERE s2.tenantId = s.tenantId AND s2.canceledAt IS NULL)
                GROUP BY p.code, p.name, p.monthlyPriceVnd, t.status
                """, Object[].class).getResultList();

        Map<String, PhanBoGoi> phanBo = new LinkedHashMap<>();
        long mrr = 0L;
        for (Object[] r : goiDangDung) {
            String ma = (String) r[0];
            String ten = (String) r[1];
            BigDecimal gia = (BigDecimal) r[2];
            long soLuong = (Long) r[3];
            String trangThaiTenant = (String) r[4];

            phanBo.merge(ma, new PhanBoGoi(ma, ten, soLuong),
                    (cu, moi) -> new PhanBoGoi(ma, ten, cu.soDoanhNghiep() + moi.soDoanhNghiep()));

            // Doanh nghiệp đang bị đình chỉ hoặc hết hạn không còn sinh doanh thu định kỳ.
            if ("ACTIVE".equals(trangThaiTenant) && gia != null) {
                mrr += gia.longValue() * soLuong;
            }
        }

        Map<String, Long> tieuThu = new HashMap<>();
        em.createQuery("""
                SELECT u.metric, sum(u.usedValue) FROM UsageRecord u
                WHERE u.metric IN ('CONVERSATION', 'AI_TOKEN') GROUP BY u.metric
                """, Object[].class)
                .getResultList()
                .forEach(r -> tieuThu.put((String) r[0], (Long) r[1]));

        return new ThongKeNenTang(
                Instant.now(),
                tong,
                theoTrangThai.getOrDefault("ACTIVE", 0L),
                theoTrangThai.getOrDefault("TRIAL", 0L),
                theoTrangThai.getOrDefault("SUSPENDED", 0L),
                theoTrangThai.getOrDefault("EXPIRED", 0L) + theoTrangThai.getOrDefault("CANCELED", 0L),
                mrr,
                tieuThu.getOrDefault("CONVERSATION", 0L),
                tieuThu.getOrDefault("AI_TOKEN", 0L),
                new ArrayList<>(phanBo.values()),
                tinhTangTruong());
    }

    /**
     * Tăng trưởng {@value #SO_THANG_TANG_TRUONG} tháng gần nhất.
     *
     * <p>Số doanh nghiệp là luỹ kế tới cuối mỗi tháng. MRR của một tháng là tổng giá gói của các
     * thuê bao đã bắt đầu trước cuối tháng đó và chưa huỷ tại thời điểm đó — tính lại từ
     * {@code periodStart} và {@code canceledAt} nên là số thật, không phải nội suy.
     */
    private List<TangTruongThang> tinhTangTruong() {
        YearMonth thangCuoi = YearMonth.now(MUI_GIO);
        YearMonth thangDau = thangCuoi.minusMonths(SO_THANG_TANG_TRUONG - 1L);
        Instant moc = thangDau.atDay(1).atStartOfDay(MUI_GIO).toInstant();

        long daCoTruocMoc = em.createQuery(
                        "SELECT count(t) FROM Tenant t WHERE t.createdAt < :moc", Long.class)
                .setParameter("moc", moc)
                .getSingleResult();

        List<Instant> ngayTao = em.createQuery(
                        "SELECT t.createdAt FROM Tenant t WHERE t.createdAt >= :moc", Instant.class)
                .setParameter("moc", moc)
                .getResultList();

        List<Object[]> thueBao = em.createQuery("""
                SELECT s.periodStart, s.canceledAt, p.monthlyPriceVnd
                FROM TenantSubscription s, SubscriptionPlan p
                WHERE p.id = s.planId
                """, Object[].class).getResultList();

        List<TangTruongThang> ra = new ArrayList<>();
        long luyKe = daCoTruocMoc;
        for (int i = 0; i < SO_THANG_TANG_TRUONG; i++) {
            YearMonth thang = thangDau.plusMonths(i);
            Instant cuoiThang = thang.atEndOfMonth().plusDays(1).atStartOfDay(MUI_GIO).toInstant();

            for (Instant t : ngayTao) {
                if (!t.isBefore(thang.atDay(1).atStartOfDay(MUI_GIO).toInstant()) && t.isBefore(cuoiThang)) {
                    luyKe++;
                }
            }

            long mrr = 0L;
            for (Object[] s : thueBao) {
                Instant batDau = (Instant) s[0];
                Instant huyLuc = (Instant) s[1];
                BigDecimal gia = (BigDecimal) s[2];
                if (gia == null || batDau == null || !batDau.isBefore(cuoiThang)) {
                    continue;
                }
                if (huyLuc != null && huyLuc.isBefore(cuoiThang)) {
                    continue;
                }
                mrr += gia.longValue();
            }

            ra.add(new TangTruongThang(thang.toString(), luyKe, mrr));
        }
        return ra;
    }

    // ─── Tiêu thụ tài nguyên AI theo doanh nghiệp ────────────────────────────

    @Transactional(readOnly = true)
    public List<TaiNguyenAiTenant> layTaiNguyenAi(int soNgay) {
        tenantContextExecutor.setPlatformAdminContext();
        LocalDate tuNgay = LocalDate.now(MUI_GIO).minusDays(Math.max(1, soNgay) - 1L);
        return dungBangTaiNguyen(tuNgay, Integer.MAX_VALUE);
    }

    /** Gộp hạn mức (usage_records) với số đo thực thi (metrics_daily) theo từng doanh nghiệp. */
    private List<TaiNguyenAiTenant> dungBangTaiNguyen(LocalDate tuNgay, int gioiHan) {
        Map<UUID, String> tenTenant = new HashMap<>();
        Map<UUID, String> goiTenant = new HashMap<>();
        Map<UUID, Long> hanMuc = new HashMap<>();

        em.createQuery("SELECT t.id, t.name FROM Tenant t", Object[].class)
                .getResultList()
                .forEach(r -> tenTenant.put((UUID) r[0], (String) r[1]));

        em.createQuery("""
                SELECT s.tenantId, p.code, p.aiTokenQuota
                FROM TenantSubscription s, SubscriptionPlan p
                WHERE p.id = s.planId AND s.canceledAt IS NULL
                  AND s.createdAt = (SELECT max(s2.createdAt) FROM TenantSubscription s2
                                     WHERE s2.tenantId = s.tenantId AND s2.canceledAt IS NULL)
                """, Object[].class).getResultList().forEach(r -> {
            goiTenant.put((UUID) r[0], (String) r[1]);
            hanMuc.put((UUID) r[0], (Long) r[2]);
        });

        Map<UUID, Long> tokenDaDung = new HashMap<>();
        em.createQuery("""
                SELECT u.tenantId, sum(u.usedValue) FROM UsageRecord u
                WHERE u.metric = 'AI_TOKEN' GROUP BY u.tenantId
                """, Object[].class)
                .getResultList()
                .forEach(r -> tokenDaDung.put((UUID) r[0], (Long) r[1]));

        List<Object[]> doDac = em.createQuery("""
                SELECT m.tenantId, sum(m.interactionCount), sum(m.costVnd),
                       sum(m.latencySumMs), sum(m.promptTokens + m.completionTokens)
                FROM MetricsDaily m WHERE m.metricDate >= :tuNgay GROUP BY m.tenantId
                """, Object[].class).setParameter("tuNgay", tuNgay).getResultList();

        Map<UUID, Object[]> theoTenant = new HashMap<>();
        doDac.forEach(r -> theoTenant.put((UUID) r[0], r));

        List<TaiNguyenAiTenant> ra = new ArrayList<>();
        for (Map.Entry<UUID, String> e : tenTenant.entrySet()) {
            UUID id = e.getKey();
            Object[] d = theoTenant.get(id);
            long soLuot = d == null ? 0L : (Long) d[1];
            BigDecimal chiPhi = d == null ? BigDecimal.ZERO : (BigDecimal) d[2];
            long tongDoTre = d == null ? 0L : (Long) d[3];

            ra.add(new TaiNguyenAiTenant(
                    id,
                    e.getValue(),
                    goiTenant.getOrDefault(id, "TRIAL"),
                    tokenDaDung.getOrDefault(id, 0L),
                    hanMuc.getOrDefault(id, 0L),
                    chiPhi == null ? 0L : chiPhi.longValue(),
                    // Chưa có lượt nào thì chưa đo được độ trễ — để null, không ghi 0.
                    soLuot > 0 ? tongDoTre / soLuot : null,
                    soLuot));
        }

        ra.sort(Comparator.comparingLong(TaiNguyenAiTenant::tokenDaDung).reversed());
        return ra.size() > gioiHan ? new ArrayList<>(ra.subList(0, gioiHan)) : ra;
    }

    // ─── Phân tích toàn nền tảng ─────────────────────────────────────────────

    @Transactional(readOnly = true)
    public PhanTichNenTang layPhanTich(Integer soNgay) {
        tenantContextExecutor.setPlatformAdminContext();
        int n = soNgay == null || soNgay <= 0 ? KHOANG_MAC_DINH : soNgay;
        LocalDate denNgay = LocalDate.now(MUI_GIO);
        LocalDate tuNgay = denNgay.minusDays(n - 1L);

        Object[] tong = em.createQuery("""
                SELECT sum(m.interactionCount), sum(m.promptTokens + m.completionTokens),
                       sum(m.costVnd), sum(m.latencySumMs), sum(m.refusalCount),
                       sum(m.positiveFeedback), sum(m.negativeFeedback)
                FROM MetricsDaily m WHERE m.metricDate BETWEEN :tu AND :den
                """, Object[].class)
                .setParameter("tu", tuNgay)
                .setParameter("den", denNgay)
                .getSingleResult();

        long soLuot = lay(tong[0]);
        long soPhanHoi = lay(tong[5]) + lay(tong[6]);
        ChiSoNenTang chiSo = new ChiSoNenTang(
                soLuot,
                lay(tong[1]),
                tong[2] == null ? 0L : ((BigDecimal) tong[2]).longValue(),
                soLuot > 0 ? lay(tong[3]) / soLuot : null,
                soLuot > 0 ? (double) lay(tong[4]) / soLuot : null,
                soPhanHoi > 0 ? (double) lay(tong[5]) / soPhanHoi : null);

        List<TokenTheoNgay> theoNgay = em.createQuery("""
                SELECT m.metricDate, sum(m.promptTokens + m.completionTokens), sum(m.costVnd)
                FROM MetricsDaily m WHERE m.metricDate BETWEEN :tu AND :den
                GROUP BY m.metricDate ORDER BY m.metricDate
                """, Object[].class)
                .setParameter("tu", tuNgay)
                .setParameter("den", denNgay)
                .getResultList().stream()
                .map(r -> new TokenTheoNgay((LocalDate) r[0], lay(r[1]),
                        r[2] == null ? 0L : ((BigDecimal) r[2]).longValue()))
                .toList();

        List<LatCat> phanBoNhanh = latCat("branch", tuNgay, denNgay);
        List<LatCat> phanBoMoHinh = latCat("modelName", tuNgay, denNgay);

        return new PhanTichNenTang(Instant.now(), tuNgay, denNgay, chiSo, theoNgay,
                phanBoNhanh, phanBoMoHinh, phanBoKenh(tuNgay, denNgay), tinhTangTruong(),
                dungBangTaiNguyen(tuNgay, 10));
    }

    /**
     * Số lượt theo loại kênh. {@code metrics_daily.channel_id} có thể rỗng với lượt không gắn
     * kênh nào — gộp riêng thành "Không xác định" thay vì bỏ đi, để tổng vẫn khớp.
     */
    private List<LatCat> phanBoKenh(LocalDate tuNgay, LocalDate denNgay) {
        Map<UUID, String> loaiKenh = new HashMap<>();
        em.createQuery("SELECT c.id, c.type FROM Channel c", Object[].class)
                .getResultList()
                .forEach(r -> loaiKenh.put((UUID) r[0], (String) r[1]));

        Map<String, Long> gop = new LinkedHashMap<>();
        em.createQuery("""
                SELECT m.channelId, sum(m.interactionCount) FROM MetricsDaily m
                WHERE m.metricDate BETWEEN :tu AND :den GROUP BY m.channelId
                """, Object[].class)
                .setParameter("tu", tuNgay)
                .setParameter("den", denNgay)
                .getResultList()
                .forEach(r -> {
                    String ten = r[0] == null ? "KHONG_XAC_DINH"
                            : loaiKenh.getOrDefault((UUID) r[0], "KHONG_XAC_DINH");
                    gop.merge(ten, lay(r[1]), Long::sum);
                });

        return gop.entrySet().stream()
                .map(e -> new LatCat(e.getKey(), e.getValue()))
                .sorted(Comparator.comparingLong(LatCat::soLuot).reversed())
                .toList();
    }

    /**
     * Gộp số lượt theo một cột phân loại của {@code metrics_daily}.
     *
     * <p>{@code truong} chỉ nhận hai hằng số do chính lớp này truyền vào ({@code branch},
     * {@code modelName}) nên không có đường cho dữ liệu người dùng lọt vào câu JPQL.
     */
    private List<LatCat> latCat(String truong, LocalDate tuNgay, LocalDate denNgay) {
        return em.createQuery("""
                SELECT m.%s, sum(m.interactionCount) FROM MetricsDaily m
                WHERE m.metricDate BETWEEN :tu AND :den AND m.%s IS NOT NULL
                GROUP BY m.%s ORDER BY sum(m.interactionCount) DESC
                """.formatted(truong, truong, truong), Object[].class)
                .setParameter("tu", tuNgay)
                .setParameter("den", denNgay)
                .getResultList().stream()
                .map(r -> new LatCat((String) r[0], lay(r[1])))
                .toList();
    }

    // ─── Gói dịch vụ ─────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<GoiDichVuAdmin> layDanhSachGoi() {
        tenantContextExecutor.setPlatformAdminContext();

        Map<UUID, Long> soTenant = new HashMap<>();
        em.createQuery("""
                SELECT s.planId, count(s) FROM TenantSubscription s
                WHERE s.canceledAt IS NULL GROUP BY s.planId
                """, Object[].class)
                .getResultList()
                .forEach(r -> soTenant.put((UUID) r[0], (Long) r[1]));

        return em.createQuery(
                        "SELECT p FROM SubscriptionPlan p ORDER BY p.sortOrder",
                        com.thesis.crm.platform.entity.SubscriptionPlan.class)
                .getResultList().stream()
                .map(p -> new GoiDichVuAdmin(
                        p.getCode(),
                        p.getName(),
                        p.getMonthlyPriceVnd() == null ? 0L : p.getMonthlyPriceVnd().longValue(),
                        p.getMaxUsers(),
                        p.getConversationQuota(),
                        p.getAiTokenQuota(),
                        p.getMaxDocuments(),
                        p.getMaxChannels(),
                        soTenant.getOrDefault(p.getId(), 0L)))
                .toList();
    }

    @Transactional
    public GoiDichVuAdmin capNhatGoi(String code, CapNhatGoiRequest req) {
        tenantContextExecutor.setPlatformAdminContext();
        String normCode = code == null ? "" : code.trim().toUpperCase();
        Boolean updated = (Boolean) em.createNativeQuery(
                        "SELECT platform.admin_update_subscription_plan("
                                + ":code, :name, :price, :maxUsers, :convQuota, :tokenQuota, :maxDocs, :maxChannels)")
                .setParameter("code", normCode)
                .setParameter("name", req.name().trim())
                .setParameter("price", BigDecimal.valueOf(req.monthlyPriceVnd()))
                .setParameter("maxUsers", req.maxUsers())
                .setParameter("convQuota", req.conversationQuota())
                .setParameter("tokenQuota", req.aiTokenQuota())
                .setParameter("maxDocs", req.maxDocuments())
                .setParameter("maxChannels", req.maxChannels())
                .getSingleResult();
        if (!Boolean.TRUE.equals(updated)) {
            throw new AppException("Không tìm thấy gói dịch vụ: " + normCode, HttpStatus.NOT_FOUND);
        }
        em.clear();
        return layDanhSachGoi().stream()
                .filter(g -> normCode.equals(g.code()))
                .findFirst()
                .orElseThrow(() -> new AppException("Không tìm thấy gói dịch vụ: " + normCode, HttpStatus.NOT_FOUND));
    }

    private static long lay(Object o) {
        return o == null ? 0L : ((Number) o).longValue();
    }
}
