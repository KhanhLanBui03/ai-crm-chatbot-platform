package com.thesis.crm.sales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Một lần tính điểm tiềm năng — {@code sales.lead_scores} (V113, ADR-0016).
 *
 * <p><b>Chỉ ghi thêm.</b> V113 thu hồi quyền {@code UPDATE} của {@code crm_app}: sửa một điểm cũ là làm
 * hỏng chính thứ UC030 6.2 cần bảo toàn — lịch sử vì sao điểm đổi. Nên mọi cột ở đây đặt
 * {@code updatable = false}: Hibernate không bao giờ sinh câu {@code UPDATE} cho bảng này, và nếu có
 * đoạn mã nào lỡ sửa một thực thể đã nạp thì thay đổi đó bị bỏ qua tại tầng JPA thay vì vỡ ở tầng quyền
 * CSDL.
 *
 * <p>Người ghi là ai-service (UC030) qua {@code POST /internal/leads/{id}/score}; java-core đọc để hiện
 * lịch sử (UC032) và xoá khi có yêu cầu xoá dữ liệu cá nhân (UC041 — {@code features} chứa vector đặc
 * trưng suy ra từ dữ liệu của khách).
 *
 * <p>{@code features} và {@code topFactors} giữ nguyên dạng chuỗi JSON: tầng trên trả thẳng ra API, dịch
 * sang {@code Map} rồi dịch về chỉ thêm một vòng không ai dùng. Cùng quy ước với
 * {@code Role.permissions} và {@code Tenant.businessHours}.
 */
@Entity
@Table(name = "lead_scores", schema = "sales")
public class LeadScore {

    public static final String LOW = "LOW";
    public static final String MEDIUM = "MEDIUM";
    public static final String HIGH = "HIGH";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "tenant_id", nullable = false, updatable = false)
    private UUID tenantId;

    @Column(name = "lead_id", nullable = false, updatable = false)
    private UUID leadId;

    /** Lặp lại từ lead để UC041 xoá được theo khách mà không phải đi qua bảng lead. */
    @Column(name = "contact_id", nullable = false, updatable = false)
    private UUID contactId;

    /** 0–100 ({@code ck} ở V113). {@code smallint} nên dùng {@code short}, không phải {@code int}. */
    @Column(name = "score", nullable = false, updatable = false)
    private short score;

    @Column(name = "model_version", nullable = false, length = 50, updatable = false)
    private String modelVersion;

    /** Vector đặc trưng lúc tính — chứa dữ liệu cá nhân, là lý do UC041 phải xoá được bảng này. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "features", nullable = false, updatable = false)
    private String features = "{}";

    /** Mảng yếu tố đóng góp, để màn chi tiết lead giải thích điểm ({@code ck_lead_scores_factors}). */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "top_factors", nullable = false, updatable = false)
    private String topFactors = "[]";

    /** {@code LOW | MEDIUM | HIGH}. */
    @Column(name = "confidence", nullable = false, length = 10, updatable = false)
    private String confidence = HIGH;

    @Column(name = "scored_at", nullable = false, updatable = false)
    private Instant scoredAt = Instant.now();

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false, updatable = false)
    private Instant updatedAt = Instant.now();

    protected LeadScore() {
        // JPA yêu cầu constructor không tham số
    }

    public LeadScore(UUID tenantId, UUID leadId, UUID contactId, short score, String modelVersion,
            String features, String topFactors, String confidence, Instant scoredAt) {
        Instant now = Instant.now();
        this.tenantId = tenantId;
        this.leadId = leadId;
        this.contactId = contactId;
        this.score = score;
        this.modelVersion = modelVersion;
        this.features = features == null ? "{}" : features;
        this.topFactors = topFactors == null ? "[]" : topFactors;
        this.confidence = confidence == null ? HIGH : confidence;
        this.scoredAt = scoredAt == null ? now : scoredAt;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getId() {
        return id;
    }

    public UUID getTenantId() {
        return tenantId;
    }

    public UUID getLeadId() {
        return leadId;
    }

    public UUID getContactId() {
        return contactId;
    }

    public short getScore() {
        return score;
    }

    public String getModelVersion() {
        return modelVersion;
    }

    public String getFeatures() {
        return features;
    }

    public String getTopFactors() {
        return topFactors;
    }

    public String getConfidence() {
        return confidence;
    }

    public Instant getScoredAt() {
        return scoredAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
