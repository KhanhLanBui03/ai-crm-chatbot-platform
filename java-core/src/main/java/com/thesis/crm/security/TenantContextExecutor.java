package com.thesis.crm.security;

import jakarta.persistence.EntityManager;
import org.hibernate.Session;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.sql.PreparedStatement;
import java.util.UUID;

/**
 * Đặt ngữ cảnh RLS ({@code app.tenant_id}, {@code app.is_platform_admin}) cho PostgreSQL bằng
 * {@code set_config(..., true)} — mức TRANSACTION (tương đương {@code SET LOCAL}).
 *
 * <p><b>Vì sao phải là transaction-local.</b> Bản cũ dùng {@code set_config(..., false)} — mức
 * SESSION — và HikariCP không chạy lệnh dọn nào khi nhận kết nối về pool. Cờ {@code app.is_platform_admin='true'}
 * (7 policy RLS dựa vào nó để BỎ QUA cách ly tenant) đặt trong một request quản trị sẽ sống trên
 * kết nối đó và đi theo sang request của người khác dùng lại kết nối ⇒ rò dữ liệu giữa tenant.
 * Transaction-local thì biến tự hết hiệu lực khi commit/rollback, không kết nối nào giữ lại được —
 * đúng CLAUDE.md luật 3: "SET LOCAL app.tenant_id trong CÙNG transaction với truy vấn".
 *
 * <p><b>Hệ quả:</b> mọi lời gọi phải nằm TRONG một {@code @Transactional}. Gọi ngoài transaction
 * thì set_config transaction-local không có tác dụng gì (và ta chặn ngay cho lỗi lộ ra to tiếng).
 * {@link TenantRlsFilter} vì vậy KHÔNG còn đặt ngữ cảnh — từng service đặt ngữ cảnh trong
 * transaction của chính nó (qua lớp này hoặc {@link TenantTransactionScope}).
 */
@Component
public class TenantContextExecutor {

    private final EntityManager entityManager;

    public TenantContextExecutor(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    private void datTrongTransaction(String sql, String value) {
        if (!TransactionSynchronizationManager.isActualTransactionActive()) {
            throw new IllegalStateException(
                    "TenantContextExecutor phải gọi bên trong @Transactional — set_config mức "
                    + "transaction không có tác dụng ngoài transaction. (" + sql + ")");
        }
        Session session = entityManager.unwrap(Session.class);
        session.doWork(connection -> {
            try (PreparedStatement ps = connection.prepareStatement(sql)) {
                if (value != null) {
                    ps.setString(1, value);
                }
                ps.execute();
            }
        });
    }

    public void setTenantContext(UUID tenantId) {
        if (tenantId != null) {
            datTrongTransaction("SELECT set_config('app.tenant_id', ?, true)", tenantId.toString());
        }
    }

    public void setPlatformAdminContext() {
        datTrongTransaction("SELECT set_config('app.is_platform_admin', 'true', true)", null);
    }

    // KHÔNG thêm lại hàm clearTenantContext()/clearPlatformAdminContext() ở đây.
    //
    // Với set_config transaction-local, biến tự hết hiệu lực khi transaction kết thúc nên clear là
    // thừa. Tệ hơn: gọi clear GIỮA một transaction sẽ xoá ngữ cảnh của phần truy vấn CÒN LẠI trong
    // chính transaction đó — đúng hình lỗi đã đo ở webhook SePay ngày 06/12/2026 (xoá ngữ cảnh
    // trước lúc commit nên flush `usage_records` bị platform.current_tenant() ném lỗi, webhook trả
    // HTTP 500 dù khách đã chuyển đủ tiền; xem ghi chú ở PaymentServiceImpl).
    //
    // Cần đổi tenant giữa transaction thì gọi thẳng setTenantContext(tenantMoi), đừng clear.
}
