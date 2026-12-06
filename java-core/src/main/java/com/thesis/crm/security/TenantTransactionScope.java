package com.thesis.crm.security;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Đặt {@code app.tenant_id} cho RLS TRONG transaction hiện tại — {@code set_config(..., true)}
 * tương đương {@code SET LOCAL}: tự hết hiệu lực khi transaction kết thúc, không rò sang request
 * khác đang dùng lại cùng kết nối trong pool.
 *
 * <p><b>Đây là lưới duy nhất — không còn lớp đỡ nào phía sau.</b> {@link TenantRlsFilter} TỪNG đặt
 * biến ở mức phiên cho cả request, nhưng đã bị gỡ (06/12/2026): filter chạy NGOÀI transaction với
 * {@code open-in-view: false} nên kết nối nó đặt biến thường khác kết nối service truy vấn — vừa
 * không đáng tin, vừa để biến sống sang request khác dùng lại kết nối trong pool (rò giữa tenant).
 * Vì vậy method {@code @Transactional} nào chạm bảng có RLS mà QUÊN gọi hàm này thì
 * {@code platform.current_tenant()} ném lỗi và endpoint trả 500 — không có gì che đỡ nữa.
 * CLAUDE.md luật 3: "SET LOCAL app.tenant_id trong CÙNG transaction với truy vấn".
 *
 * <p>Cùng câu đó XOÁ {@code app.is_platform_admin} trong transaction: một kết nối từng phục vụ
 * quản trị nền tảng có thể còn cờ này ở MỨC PHIÊN, và khi đó {@code current_tenant()} (V123) trả
 * NULL — policy cho thấy mọi tenant dù {@code app.tenant_id} đã đặt đúng. Request đã có tenant thì
 * không bao giờ là quản trị nền tảng.
 *
 * <p>Gọi ở đầu mọi phương thức {@code @Transactional} chạm bảng có RLS. Gọi ngoài transaction là
 * lỗi lập trình — ném ngay thay vì âm thầm không có tác dụng.
 */
@Component
public class TenantTransactionScope {

    private final JdbcTemplate jdbcTemplate;

    public TenantTransactionScope(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void apply(UUID tenantId) {
        if (tenantId == null) {
            throw new IllegalStateException("Thiếu tenantId — không bao giờ chạy truy vấn nghiệp vụ không có tenant.");
        }
        if (!TransactionSynchronizationManager.isActualTransactionActive()) {
            throw new IllegalStateException("TenantTransactionScope.apply() phải gọi bên trong @Transactional.");
        }
        jdbcTemplate.queryForList(
                "SELECT set_config('app.tenant_id', ?, true), set_config('app.is_platform_admin', '', true)",
                tenantId.toString());
    }
}
