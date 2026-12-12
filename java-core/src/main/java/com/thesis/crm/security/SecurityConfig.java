package com.thesis.crm.security;

import com.thesis.crm.config.InternalApiProperties;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.util.StringUtils;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final RsaKeyProperties rsaKeyProperties;
    private final TenantRlsFilter tenantRlsFilter;
    private final InternalApiProperties internalApi;

    public SecurityConfig(RsaKeyProperties rsaKeyProperties, TenantRlsFilter tenantRlsFilter,
            InternalApiProperties internalApi) {
        this.rsaKeyProperties = rsaKeyProperties;
        this.tenantRlsFilter = tenantRlsFilter;
        this.internalApi = internalApi;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public JwtDecoder jwtDecoder() {
        return NimbusJwtDecoder.withPublicKey(rsaKeyProperties.getPublicKey()).build();
    }

    /**
     * Bề mặt chỉ ai-service gọi (UC026, UC041 — Q3 của GD3): không JWT người dùng,
     * bắt buộc
     * {@code X-Internal-Token} khớp {@code crm.internal.api-token}. Thiếu/sai token
     * → 401; có token
     * mà vẫn bị chặn (không có) → 403. Gateway không định tuyến
     * {@code /internal/**} (chỉ mở
     * {@code /api/v1/**}), token là lớp chặn thứ hai cho trường hợp ai đó gọi thẳng
     * cổng java-core.
     *
     * <p>
     * Đứng TRƯỚC hai chuỗi kia: chuỗi có {@code securityMatcher} hẹp nhất phải được
     * xét trước, nếu
     * không thì {@code anyRequest().authenticated()} của chuỗi JWT nuốt mất đường
     * này.
     */
    @Bean
    @org.springframework.core.annotation.Order(0)
    public SecurityFilterChain internalSecurityFilterChain(HttpSecurity http, JsonSecurityErrorHandler loi)
            throws Exception {
        http
                .securityMatcher("/internal/**")
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .addFilterBefore(new InternalTokenFilter(internalApi), AnonymousAuthenticationFilter.class)
                .authorizeHttpRequests(auth -> auth.anyRequest().hasRole(InternalTokenFilter.ROLE))
                .exceptionHandling(e -> e.authenticationEntryPoint(loi).accessDeniedHandler(loi));
        return http.build();
    }

    @Bean
    @org.springframework.core.annotation.Order(1)
    public SecurityFilterChain publicSecurityFilterChain(HttpSecurity http) throws Exception {
        http
                .securityMatcher(
                        "/api/v1/auth/**",
                        "/.well-known/jwks.json",
                        "/actuator/**",
                        "/ws/**",
                        // UC009/UC010 — widget của khách vãng lai, xác thực bằng token widget ký HMAC
                        // trong WidgetService, không phải JWT nhân viên
                        "/api/v1/widget/**",
                        // SePay webhook (xác thực bằng Apikey trong PaymentService)
                        "/api/v1/payments/webhook/sepay")
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(widgetCors()))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
        return http.build();
    }

    /**
     * Widget chạy trên website của DOANH NGHIỆP (tên miền bất kỳ) nên CORS phải mở
     * cho mọi Origin ở
     * {@code /api/v1/widget/**}. Không phải lỗ hổng: danh sách tên miền được phép
     * kiểm ở máy chủ cho
     * từng widget (WidgetOriginPolicy), và không dùng cookie
     * ({@code allowCredentials=false}).
     */
    private static org.springframework.web.cors.CorsConfigurationSource widgetCors() {
        org.springframework.web.cors.CorsConfiguration c = new org.springframework.web.cors.CorsConfiguration();
        c.addAllowedOriginPattern("*");
        c.setAllowedMethods(java.util.List.of("GET", "POST", "OPTIONS"));
        c.setAllowedHeaders(java.util.List.of("Content-Type", "X-Widget-Token", "X-Trace-Id"));
        c.setAllowCredentials(false);
        c.setMaxAge(3600L);
        org.springframework.web.cors.UrlBasedCorsConfigurationSource src = new org.springframework.web.cors.UrlBasedCorsConfigurationSource();
        src.registerCorsConfiguration("/api/v1/widget/**", c);
        return src;
    }

    /**
     * Phân quyền UC018 đặt ở chuỗi filter, không ở {@code @PreAuthorize}: kiểm ở
     * đây thì người
     * thiếu quyền nhận 403 TRƯỚC khi servlet đọc tệp 20 MiB và trước khi form được
     * validate. Để ở
     * controller thì quyền chỉ được kiểm sau khi bind xong — người thiếu quyền gửi
     * tiêu đề sai nhận
     * 422, tức là được biết luật validate của một thao tác mình không được làm.
     *
     * <p>
     * {@code loi} viết 401/403 thành {@code ApiResponse} có {@code traceId}, cùng
     * hình dạng với
     * mọi lỗi khác thay vì thân rỗng.
     */
    @Bean
    @org.springframework.core.annotation.Order(2)
    public SecurityFilterChain authenticatedSecurityFilterChain(HttpSecurity http, JsonSecurityErrorHandler loi)
            throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // Cổng quản trị NỀN TẢNG — chỉ chủ nền tảng, không phải quản trị viên của một
                        // doanh nghiệp. Dữ liệu ở đây là liên tenant (danh sách mọi doanh nghiệp, MRR,
                        // tổng token AI) nên lọt một bậc quyền là rò rỉ giữa tenant, tức chỉ số §1.6
                        // "rò rỉ = 0" bị phá. Đặt Ở ĐÂY thay vì chỉ kiểm tay trong controller: controller
                        // admin thêm sau này không thể lỡ quên, và người thiếu quyền nhận 403 trước khi
                        // vào service — nơi có lệnh mở cờ bỏ qua RLS.
                        .requestMatchers("/api/v1/admin", "/api/v1/admin/**").hasRole("PLATFORM_ADMIN")
                        // UC018 tiền điều kiện: "có vai trò quản trị của doanh nghiệp".
                        .requestMatchers(HttpMethod.POST, "/api/v1/documents").hasRole("TENANT_ADMIN")
                        // UC020: sửa · nạp lại · gỡ — 403 FORBIDDEN cho người không có vai trò quản
                        // trị.
                        // Đọc danh sách, chi tiết, đoạn và tiến độ thì mọi nhân viên của doanh nghiệp.
                        .requestMatchers(HttpMethod.PATCH, "/api/v1/documents/*").hasRole("TENANT_ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/v1/documents/*").hasRole("TENANT_ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/v1/documents/*/reindex").hasRole("TENANT_ADMIN")
                        // UC041: tạo yêu cầu xoá thì mọi nhân viên (thay mặt khách); đọc, xem trước,
                        // xác minh danh
                        // tính và thực thi chỉ quản trị viên — thao tác không đảo ngược được.
                        .requestMatchers(HttpMethod.POST, "/api/v1/erasure-requests").authenticated()
                        .requestMatchers("/api/v1/erasure-requests", "/api/v1/erasure-requests/**")
                        .hasRole("TENANT_ADMIN")
                        // Bảng giá trên trang chủ công khai: chỉ tên gói, giá, hạn mức — thông tin vốn
                        // để quảng
                        // cáo. Để ở CHUỖI NÀY (không phải chuỗi công khai) để người đã đăng nhập vẫn
                        // được đọc
                        // token và đánh dấu "gói hiện tại" (SCR013).
                        .requestMatchers(HttpMethod.GET, "/api/v1/plans").permitAll()
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt.decoder(jwtDecoder()).jwtAuthenticationConverter(jwtAuthenticationConverter()))
                        .authenticationEntryPoint(loi)
                        .accessDeniedHandler(loi))
                .exceptionHandling(e -> e.authenticationEntryPoint(loi).accessDeniedHandler(loi))
                .addFilterAfter(tenantRlsFilter,
                        org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter.class);

        return http.build();
    }

    /**
     * Claim {@code role} → quyền {@code ROLE_<role>} để dùng được
     * {@code hasRole(...)}, GỘP với
     * {@code SCOPE_*} mặc định lấy từ claim {@code scope} — không thay thế, để chỗ
     * nào kiểm theo scope
     * vẫn chạy như cũ.
     */
    private static JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtGrantedAuthoritiesConverter scope = new JwtGrantedAuthoritiesConverter();
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            Collection<GrantedAuthority> quyen = new ArrayList<>(scope.convert(jwt));
            String vaiTro = jwt.getClaimAsString("role");
            if (StringUtils.hasText(vaiTro)) {
                quyen.add(new SimpleGrantedAuthority("ROLE_" + vaiTro));
            }
            return List.copyOf(quyen);
        });
        return converter;
    }
}
