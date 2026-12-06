package com.thesis.crm.platform.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Một yêu cầu xoá dữ liệu cá nhân — {@code platform.data_erasure_requests} (V109, UC041).
 *
 * <p>Vòng đời theo đúng các bước của đặc tả: {@code PENDING} (tiếp nhận) → xác minh danh tính →
 * {@code IN_PROGRESS} (đang thực thi) → {@code COMPLETED} hoặc {@code PARTIALLY_FAILED}. Không có
 * {@code CANCELLED}: nghĩa vụ theo Nghị định 13/2023/NĐ-CP không cho phép bỏ ngang một yêu cầu đã tiếp
 * nhận.
 *
 * <p>{@code items} là biên bản: mảng {@code MucXoa} ({@code ErasureDtos.ErasureItem}) ghi từng bảng trong
 * phạm vi, hành động, trạng thái và số dòng bị đụng. Giữ nguyên dạng chuỗi JSON ở đây vì tầng service đã
 * có sẵn đường đọc/ghi bằng Jackson sang chính record {@code MucXoa} — mang vào Entity thành
 * {@code List<Map>} rồi lại dịch về record là thêm một vòng dịch không ai cần. Cùng quy ước với
 * {@code Role#permissions}.
 *
 * <p>Hai bất biến do CSDL giữ, KHÔNG phải do Entity — nên đừng gỡ chúng khỏi V109 vì "đã kiểm ở Java":
 * {@code ck_erasure_verified} buộc người xác minh và thời điểm xác minh cùng có hoặc cùng không, và
 * {@code ck_erasure_gate} chặn mọi trạng thái khác {@code PENDING} khi chưa xác minh danh tính. Lớp chặn
 * ở CSDL là lớp cuối (luồng phụ 3.1 của đặc tả), còn phép kiểm ở service chỉ để báo lỗi dễ hiểu.
 */
@Entity
@DynamicUpdate
@Table(name = "data_erasure_requests", schema = "platform")
public class DataErasureRequest {

    public static final String PENDING = "PENDING";
    public static final String IN_PROGRESS = "IN_PROGRESS";
    public static final String COMPLETED = "COMPLETED";
    public static final String PARTIALLY_FAILED = "PARTIALLY_FAILED";

    /** Khách tự gửi yêu cầu. */
    public static final String BY_CONTACT = "CONTACT";
    /** Nhân viên tạo thay mặt khách. */
    public static final String BY_STAFF = "STAFF";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "tenant_id", nullable = false, updatable = false)
    private UUID tenantId;

    @Column(name = "contact_id", nullable = false, updatable = false)
    private UUID contactId;

    /** {@code CONTACT | STAFF}. */
    @Column(name = "requested_by", nullable = false, length = 20, updatable = false)
    private String requestedBy = BY_STAFF;

    /** Căn cứ pháp lý, tối đa 2.000 ký tự (phép kiểm ở service). Bắt buộc có từ lúc tạo. */
    @Column(name = "legal_basis", nullable = false, updatable = false)
    private String legalBasis;

    @Column(name = "status", nullable = false, length = 30)
    private String status = PENDING;

    /** Mảng {@code MucXoa} — biên bản từng bảng. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "items", nullable = false)
    private String items = "[]";

    @Column(name = "identity_verified_by")
    private UUID identityVerifiedBy;

    @Column(name = "identity_verified_at")
    private Instant identityVerifiedAt;

    /** Giới hạn phạm vi phải hiện cho người duyệt; sau khi thực thi thay bằng câu của ai-service. */
    @Column(name = "external_systems_note")
    private String externalSystemsNote;

    /**
     * Luôn {@code null} — biên bản bản gọn (chốt Q4 của giai đoạn 3): biên bản là chính {@code items} cộng
     * người/lúc xác minh cộng lúc hoàn tất, không xuất ra tệp riêng. Cột giữ lại để sau này xuất tệp thì
     * không phải thêm migration.
     */
    @Column(name = "certificate_uri")
    private String certificateUri;

    @Column(name = "requested_at", nullable = false, updatable = false)
    private Instant requestedAt = Instant.now();

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected DataErasureRequest() {
        // JPA yêu cầu constructor không tham số
    }

    public DataErasureRequest(UUID tenantId, UUID contactId, String requestedBy, String legalBasis, String items,
            String externalSystemsNote) {
        Instant now = Instant.now();
        this.tenantId = tenantId;
        this.contactId = contactId;
        this.requestedBy = requestedBy == null ? BY_STAFF : requestedBy;
        this.legalBasis = legalBasis;
        this.status = PENDING;
        this.items = items == null ? "[]" : items;
        this.externalSystemsNote = externalSystemsNote;
        this.requestedAt = now;
        this.createdAt = now;
        this.updatedAt = now;
    }

    /** UC041 bước 4 — người và thời điểm đặt cùng nhau, đúng theo {@code ck_erasure_verified}. */
    public void xacMinh(UUID userId, Instant luc) {
        this.identityVerifiedBy = userId;
        this.identityVerifiedAt = luc;
        this.updatedAt = luc;
    }

    /**
     * UC041 bước 8. {@code startedAt} chỉ ghi lần đầu — lần chạy lại phần dở dang (luồng phụ 8.1) không
     * làm mất mốc bắt đầu thật.
     */
    public void batDauThucThi(Instant luc) {
        this.status = IN_PROGRESS;
        if (this.startedAt == null) {
            this.startedAt = luc;
        }
        this.updatedAt = luc;
    }

    /**
     * UC041 bước 10. {@code completedAt} chỉ có khi mọi mục đã xong — {@code PARTIALLY_FAILED} xoá mốc
     * hoàn tất về {@code null} để lần chạy lại sau còn ghi được mốc thật, và để màn danh sách không hiện
     * một yêu cầu dở dang như đã kết thúc.
     */
    public void ketThuc(String trangThai, String items, String ghiChuNgoai, Instant luc) {
        this.status = trangThai;
        this.items = items;
        if (ghiChuNgoai != null) {
            this.externalSystemsNote = ghiChuNgoai;
        }
        this.completedAt = COMPLETED.equals(trangThai) ? luc : null;
        this.updatedAt = luc;
    }

    public boolean daXacMinh() {
        return identityVerifiedAt != null;
    }

    public UUID getId() {
        return id;
    }

    public UUID getTenantId() {
        return tenantId;
    }

    public UUID getContactId() {
        return contactId;
    }

    public String getRequestedBy() {
        return requestedBy;
    }

    public String getLegalBasis() {
        return legalBasis;
    }

    public String getStatus() {
        return status;
    }

    public String getItems() {
        return items;
    }

    public UUID getIdentityVerifiedBy() {
        return identityVerifiedBy;
    }

    public Instant getIdentityVerifiedAt() {
        return identityVerifiedAt;
    }

    public String getExternalSystemsNote() {
        return externalSystemsNote;
    }

    public String getCertificateUri() {
        return certificateUri;
    }

    public Instant getRequestedAt() {
        return requestedAt;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
