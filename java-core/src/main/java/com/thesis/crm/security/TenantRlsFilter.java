package com.thesis.crm.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Filter này CỐ Ý không còn đặt ngữ cảnh RLS.
 *
 * <p><b>Vì sao bỏ.</b> Bản cũ đặt {@code app.tenant_id}/{@code app.is_platform_admin} ở mức SESSION
 * ngay trong filter. Filter là {@link OncePerRequestFilter} chạy NGOÀI transaction, với
 * {@code open-in-view: false}, nên: (1) kết nối filter dùng để đặt biến thường KHÁC kết nối mà
 * service dùng để truy vấn ⇒ việc đặt vừa không đáng tin, vừa làm claim vai trò lúc đúng lúc sai;
 * (2) biến mức session sống qua lần dùng kết nối sau trong pool ⇒ một request quản trị có thể để
 * sót cờ {@code is_platform_admin='true'} rồi request của tenant khác dùng lại kết nối đó, bỏ qua
 * cách ly tenant.
 *
 * <p><b>Thay bằng.</b> Mỗi service đặt ngữ cảnh TRONG transaction của chính nó — qua
 * {@link TenantTransactionScope#apply(java.util.UUID)} hoặc {@link TenantContextExecutor} (giờ đã
 * là transaction-local). Đúng CLAUDE.md luật 3. Giữ lớp này (vẫn gắn ở {@code SecurityConfig}) để
 * không đổi thứ tự chuỗi filter; nó chỉ chuyển tiếp request.
 *
 * <p>Giả mạo {@code X-Tenant-Id} vẫn vô hại: service lấy tenant từ JWT đã xác thực
 * ({@code CurrentActor}/{@code SecurityUtils}), không bao giờ từ header.
 */
@Component
public class TenantRlsFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        filterChain.doFilter(request, response);
    }
}
