package com.thesis.crm.platform.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/**
 * Lần cuối một nhân viên còn hoạt động trên Hộp thư — {@code platform.user_presence} (V131).
 *
 * <p>Một dòng cho một người, khoá chính là {@code user_id} (không phải cặp với tenant): một người chỉ
 * thuộc một doanh nghiệp, nên khoá đơn là đủ và câu {@code ON CONFLICT (user_id)} ở
 * {@code AssignmentRepository.touchPresence} dựa vào đúng điều đó.
 *
 * <p>"Đang trực" KHÔNG phải một cột — nó là phép so {@code lastActiveAt > now() - 2 phút}, tính lúc đọc
 * ({@code AssignmentRepository.ONLINE_WINDOW}). Lưu một cờ {@code online} thì phải có người tắt cờ khi
 * nhân viên đóng tab, mà lúc đó không ai gọi được tới máy chủ nữa — cờ sẽ kẹt ở "đang trực" và UC015 giao
 * việc cho người đã về.
 *
 * <p>Bảng ghi liên tục: Hộp thư hỏi máy chủ mỗi 5 giây, nên đường ghi giới hạn tối đa một lần mỗi phút
 * và đi bằng một câu {@code INSERT … ON CONFLICT DO UPDATE} thay vì {@code persist()} — hai yêu cầu của
 * cùng một người bay song song là chuyện thường, cả hai cùng thấy "chưa có dòng" rồi cùng chèn thì một
 * yêu cầu vấp khoá chính và người dùng nhận lỗi 500. Entity này dùng cho đường ĐỌC và cho việc xoá theo
 * doanh nghiệp.
 */
@Entity
@Table(name = "user_presence", schema = "platform")
public class UserPresence {

    @Id
    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Column(name = "tenant_id", nullable = false, updatable = false)
    private UUID tenantId;

    @Column(name = "last_active_at", nullable = false)
    private Instant lastActiveAt = Instant.now();

    protected UserPresence() {
        // JPA yêu cầu constructor không tham số
    }

    public UserPresence(UUID userId, UUID tenantId, Instant lastActiveAt) {
        this.userId = userId;
        this.tenantId = tenantId;
        this.lastActiveAt = lastActiveAt == null ? Instant.now() : lastActiveAt;
    }

    /** Có hoạt động trong {@code cuaSo} tính từ {@code moc} — cùng phép so với câu SQL của hàng chờ. */
    public boolean dangTruc(Instant moc, java.time.Duration cuaSo) {
        return lastActiveAt.isAfter(moc.minus(cuaSo));
    }

    public void chamLuc(Instant luc) {
        this.lastActiveAt = luc;
    }

    public UUID getUserId() {
        return userId;
    }

    public UUID getTenantId() {
        return tenantId;
    }

    public Instant getLastActiveAt() {
        return lastActiveAt;
    }
}
