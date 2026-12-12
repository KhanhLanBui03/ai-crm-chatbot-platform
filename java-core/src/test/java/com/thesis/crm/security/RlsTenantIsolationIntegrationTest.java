package com.thesis.crm.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;
import org.testcontainers.utility.MountableFile;

/**
 * Kiểm thử tích hợp chứng minh "0 rò tenant" trên PostgreSQL THẬT (role runtime {@code crm_app},
 * không phải chủ bảng — RLS có hiệu lực bắt buộc):
 * <ul>
 *   <li>Cách ly dữ liệu giữa Tenant A và Tenant B trên {@code engagement.contacts},
 *       {@code platform.users}, {@code sales.lead_scores}.</li>
 *   <li>Cờ {@code app.is_platform_admin} dùng {@code set_config(..., true)} mức transaction,
 *       không rò sang kết nối kế tiếp trong HikariCP pool (giới hạn pool = 2 để ép tái sử dụng).</li>
 *   <li>{@link TenantContextExecutor} từ chối gọi ngoài transaction (fail-loud).</li>
 *   <li>V144: {@code sales.lead_scores} cho {@code PLATFORM_ADMIN} đọc liên tenant nhưng vẫn cô lập từng tenant.</li>
 *   <li>Cổng {@code /api/v1/admin/**} và các endpoint tenant trả đúng 200 / 403 theo vai trò.</li>
 *   <li>{@code GET /api/v1/me} giữ nguyên {@code roleCode=TENANT_ADMIN} qua 30 lượt xen kẽ request platform admin.</li>
 * </ul>
 */
@SpringBootTest
@AutoConfigureMockMvc
class RlsTenantIsolationIntegrationTest {

    static final PostgreSQLContainer<?> PG = new PostgreSQLContainer<>(
            DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres"))
            .withDatabaseName("thesis_crm")
            .withUsername("crm_owner")
            .withPassword("changeme")
            .withCopyFileToContainer(
                    MountableFile.forHostPath(Path.of("..", "scripts", "init-db.sql").toAbsolutePath()),
                    "/docker-entrypoint-initdb.d/00-init.sql");

    static {
        PG.start();
    }

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", PG::getJdbcUrl);
        r.add("spring.datasource.username", () -> "crm_app");
        r.add("spring.datasource.password", () -> "changeme");
        r.add("spring.datasource.hikari.maximum-pool-size", () -> "2");
        r.add("spring.flyway.user", () -> "crm_owner");
        r.add("spring.flyway.password", () -> "changeme");
        r.add("eureka.client.enabled", () -> "false");
        r.add("crm.outbox.publisher.enabled", () -> "false");
        r.add("inbox.watchdog.enabled", () -> "false");
    }

    static final UUID TENANT_A = UUID.fromString("aaaaaaaa-0000-4000-8000-000000000001");
    static final UUID TENANT_B = UUID.fromString("bbbbbbbb-0000-4000-8000-000000000002");
    static final UUID USER_A = UUID.fromString("aaaaaaaa-1111-4000-8000-000000000001");
    static final UUID USER_B = UUID.fromString("bbbbbbbb-2222-4000-8000-000000000002");
    static final UUID PLATFORM_USER = UUID.fromString("a0000000-0000-4000-8000-000000000099");

    static final UUID CONTACT_A = UUID.fromString("aaaaaaaa-3333-4000-8000-000000000001");
    static final UUID CONTACT_B = UUID.fromString("bbbbbbbb-4444-4000-8000-000000000002");
    static final UUID LEAD_A = UUID.fromString("aaaaaaaa-5555-4000-8000-000000000001");
    static final UUID LEAD_B = UUID.fromString("bbbbbbbb-6666-4000-8000-000000000002");
    static final UUID SCORE_A = UUID.fromString("aaaaaaaa-7777-4000-8000-000000000001");
    static final UUID SCORE_B = UUID.fromString("bbbbbbbb-8888-4000-8000-000000000002");

    private static boolean seeded;

    @Autowired MockMvc mvc;
    @Autowired TenantTransactionScope tenantScope;
    @Autowired TenantContextExecutor tenantExecutor;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactionManager;

    @BeforeEach
    void seedTenants() throws Exception {
        if (seeded) {
            return;
        }
        seeded = true;
        // Dùng crm_owner (superuser của container test) để gieo dữ liệu nền hai tenant độc lập.
        try (Connection c = DriverManager.getConnection(PG.getJdbcUrl(), "crm_owner", "changeme")) {
            UUID tenantAdminRoleId = null;
            try (PreparedStatement ps = c.prepareStatement(
                    "SELECT id FROM platform.roles WHERE code = 'TENANT_ADMIN' AND tenant_id IS NULL LIMIT 1");
                 ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    tenantAdminRoleId = rs.getObject(1, UUID.class);
                }
            }
            assertThat(tenantAdminRoleId).isNotNull();

            insertTenant(c, TENANT_A, "Doanh nghiep A", "dn-a-rls", "admin@a-rls.vn");
            insertTenant(c, TENANT_B, "Doanh nghiep B", "dn-b-rls", "admin@b-rls.vn");

            insertUser(c, USER_A, TENANT_A, "admin@a-rls.vn", "Quan tri A");
            insertUser(c, USER_B, TENANT_B, "admin@b-rls.vn", "Quan tri B");

            assignRole(c, USER_A, tenantAdminRoleId, TENANT_A);
            assignRole(c, USER_B, tenantAdminRoleId, TENANT_B);

            insertContact(c, CONTACT_A, TENANT_A, "Khach hang A", "0901000001");
            insertContact(c, CONTACT_B, TENANT_B, "Khach hang B", "0902000002");

            insertLeadAndScore(c, LEAD_A, SCORE_A, TENANT_A, CONTACT_A, (short) 85);
            insertLeadAndScore(c, LEAD_B, SCORE_B, TENANT_B, CONTACT_B, (short) 42);
        }
    }

    @Test
    void tenantBKhongDocDuocDuLieuCuaTenantATrenBangRls() {
        UUID insertedByA = UUID.randomUUID();
        inTx(() -> {
            tenantScope.apply(TENANT_A);
            jdbc.update("""
                    INSERT INTO engagement.contacts (id, tenant_id, full_name, phone, primary_channel, status)
                    VALUES (?, ?, 'Khach rieng cua A', '0909888777', 'PHONE', 'ACTIVE')""",
                    insertedByA, TENANT_A);
        });

        inTx(() -> {
            tenantScope.apply(TENANT_B);

            List<UUID> contactIds = jdbc.queryForList(
                    "SELECT id FROM engagement.contacts WHERE id IN (?, ?)", UUID.class, CONTACT_A, insertedByA);
            List<UUID> allSeenContacts = jdbc.queryForList("SELECT id FROM engagement.contacts", UUID.class);
            List<UUID> seenUsers = jdbc.queryForList("SELECT id FROM platform.users", UUID.class);
            List<UUID> seenScores = jdbc.queryForList("SELECT id FROM sales.lead_scores", UUID.class);

            assertThat(contactIds).isEmpty();
            assertThat(allSeenContacts).contains(CONTACT_B).doesNotContain(CONTACT_A, insertedByA);
            assertThat(seenUsers).contains(USER_B).doesNotContain(USER_A);
            assertThat(seenScores).contains(SCORE_B).doesNotContain(SCORE_A);
        });
    }

    @Test
    void coPlatformAdminKhongRoRaConnectionPoolSauKhiTransactionKetThuc() {
        // Phiên quản trị nền tảng: bật is_platform_admin transaction-local và đọc được cả hai tenant trên bảng cho phép.
        inTx(() -> {
            tenantExecutor.setPlatformAdminContext();
            List<UUID> allTenants = jdbc.queryForList(
                    "SELECT id FROM platform.tenants WHERE id IN (?, ?)", UUID.class, TENANT_A, TENANT_B);
            assertThat(allTenants).containsExactlyInAnyOrder(TENANT_A, TENANT_B);
        });

        // Pool chỉ có 2 kết nối: 10 transaction kế tiếp chắc chắn dùng lại đúng kết nối vừa chạy admin.
        for (int i = 0; i < 10; i++) {
            inTx(() -> {
                String adminFlag = jdbc.queryForObject(
                        "SELECT current_setting('app.is_platform_admin', true)", String.class);
                assertThat(adminFlag).isNullOrEmpty();
                assertThatThrownBy(() -> jdbc.queryForObject("SELECT platform.current_tenant()", UUID.class))
                        .isInstanceOf(DataAccessException.class);
            });
        }

        // Đặt lại ngữ cảnh Tenant B ngay sau một transaction platform admin -> vẫn chỉ thấy B.
        inTx(() -> tenantExecutor.setPlatformAdminContext());
        inTx(() -> {
            tenantScope.apply(TENANT_B);
            List<UUID> seen = jdbc.queryForList("SELECT id FROM engagement.contacts", UUID.class);
            assertThat(seen).contains(CONTACT_B).doesNotContain(CONTACT_A);
        });
    }

    @Test
    void tenantContextExecutorChanLoiKhiGoiNgoaiTransaction() {
        assertThatThrownBy(() -> tenantExecutor.setPlatformAdminContext())
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> tenantExecutor.setTenantContext(TENANT_A))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void leadScoresRlsChoPhepPlatformAdminVaCachLyGiuaTenant() {
        inTx(() -> {
            tenantExecutor.setPlatformAdminContext();
            List<UUID> allScores = jdbc.queryForList(
                    "SELECT id FROM sales.lead_scores WHERE id IN (?, ?)", UUID.class, SCORE_A, SCORE_B);
            assertThat(allScores).containsExactlyInAnyOrder(SCORE_A, SCORE_B);
        });

        inTx(() -> {
            tenantScope.apply(TENANT_A);
            List<UUID> scoresA = jdbc.queryForList("SELECT id FROM sales.lead_scores", UUID.class);
            assertThat(scoresA).containsExactly(SCORE_A);
        });

        inTx(() -> {
            tenantScope.apply(TENANT_B);
            List<UUID> scoresB = jdbc.queryForList("SELECT id FROM sales.lead_scores", UUID.class);
            assertThat(scoresB).containsExactly(SCORE_B);
        });
    }

    @Test
    void congAdminVaEndpointTenantTra200Va403DungVaiTro() throws Exception {
        String[] adminPaths = {
                "/api/v1/admin/overview",
                "/api/v1/admin/analytics",
                "/api/v1/admin/ai-usage",
                "/api/v1/admin/plans",
                "/api/v1/admin/tenants"
        };
        for (String path : adminPaths) {
            mvc.perform(get(path).with(asPlatformAdmin())).andExpect(status().isOk());
            mvc.perform(get(path).with(asTenantAdmin(TENANT_A, USER_A))).andExpect(status().isForbidden());
        }

        // Mỗi đường dưới đây đi qua một service KHÁC nhau, nên danh sách này đóng vai trò chốt chặn:
        // service nào quên gọi TenantTransactionScope.apply() thì platform.current_tenant() ném lỗi
        // và ô tương ứng đổi từ 200 sang 500.
        //
        // `/payments/orders` thêm ngày 06/12/2026 sau khi review bắt được: PaymentServiceImpl có 5
        // method tenant-facing (createOrder/getOrder/listOrders/cancelOrder/simulatePaid) đều thiếu
        // apply(), trong khi bảng platform.payment_transactions bật FORCE RLS. Bản test trước không
        // chạm endpoint thanh toán nào nên vẫn xanh dù cả luồng thanh toán đã 500.
        String[] tenantPaths = {
                "/api/v1/contacts",
                "/api/v1/subscription",
                "/api/v1/users",
                "/api/v1/roles",
                "/api/v1/tenant",
                "/api/v1/payments/orders"
        };
        for (String path : tenantPaths) {
            mvc.perform(get(path).with(asTenantAdmin(TENANT_A, USER_A))).andExpect(status().isOk());
            mvc.perform(get(path).with(asPlatformAdmin())).andExpect(status().isForbidden());
        }
    }

    @Test
    void hoSoCuaToiGiuRoleOnDinh30LuotXenKePlatformAdmin() throws Exception {
        for (int i = 0; i < 30; i++) {
            if (i % 5 == 0) {
                mvc.perform(get("/api/v1/admin/overview").with(asPlatformAdmin()))
                        .andExpect(status().isOk());
            }
            mvc.perform(get("/api/v1/me").with(asTenantAdmin(TENANT_A, USER_A)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.roleCode").value("TENANT_ADMIN"))
                    .andExpect(jsonPath("$.data.email").value("admin@a-rls.vn"));
        }
    }

    private void inTx(Runnable action) {
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> action.run());
    }

    private static JwtRequestPostProcessor asTenantAdmin(UUID tenantId, UUID userId) {
        return jwt().jwt(j -> j.subject(userId.toString())
                        .claim("tenant_id", tenantId.toString())
                        .claim("role", "TENANT_ADMIN"))
                .authorities(new SimpleGrantedAuthority("ROLE_TENANT_ADMIN"));
    }

    private static JwtRequestPostProcessor asPlatformAdmin() {
        return jwt().jwt(j -> j.subject(PLATFORM_USER.toString())
                        .claim("role", "PLATFORM_ADMIN"))
                .authorities(new SimpleGrantedAuthority("ROLE_PLATFORM_ADMIN"));
    }

    private static void insertTenant(Connection c, UUID id, String name, String slug, String email) throws Exception {
        try (PreparedStatement ps = c.prepareStatement(
                "INSERT INTO platform.tenants (id, name, slug, contact_email, status) VALUES (?, ?, ?, ?, 'ACTIVE')")) {
            ps.setObject(1, id);
            ps.setString(2, name);
            ps.setString(3, slug);
            ps.setString(4, email);
            ps.executeUpdate();
        }
    }

    private static void insertUser(Connection c, UUID id, UUID tenantId, String email, String fullName) throws Exception {
        try (PreparedStatement ps = c.prepareStatement("""
                INSERT INTO platform.users (id, tenant_id, email, password_hash, full_name, scope, status)
                VALUES (?, ?, ?, 'x', ?, 'TENANT', 'ACTIVE')""")) {
            ps.setObject(1, id);
            ps.setObject(2, tenantId);
            ps.setString(3, email);
            ps.setString(4, fullName);
            ps.executeUpdate();
        }
    }

    private static void assignRole(Connection c, UUID userId, UUID roleId, UUID tenantId) throws Exception {
        try (PreparedStatement ps = c.prepareStatement(
                "INSERT INTO platform.user_roles (user_id, role_id, tenant_id) VALUES (?, ?, ?)")) {
            ps.setObject(1, userId);
            ps.setObject(2, roleId);
            ps.setObject(3, tenantId);
            ps.executeUpdate();
        }
    }

    private static void insertContact(Connection c, UUID id, UUID tenantId, String name, String phone) throws Exception {
        try (PreparedStatement ps = c.prepareStatement("""
                INSERT INTO engagement.contacts (id, tenant_id, full_name, phone, primary_channel, status)
                VALUES (?, ?, ?, ?, 'PHONE', 'ACTIVE')""")) {
            ps.setObject(1, id);
            ps.setObject(2, tenantId);
            ps.setString(3, name);
            ps.setString(4, phone);
            ps.executeUpdate();
        }
    }

    private static void insertLeadAndScore(Connection c, UUID leadId, UUID scoreId, UUID tenantId,
                                           UUID contactId, short score) throws Exception {
        try (PreparedStatement ps = c.prepareStatement("""
                INSERT INTO sales.leads (id, tenant_id, contact_id, source, status)
                VALUES (?, ?, ?, 'MANUAL', 'NEW')""")) {
            ps.setObject(1, leadId);
            ps.setObject(2, tenantId);
            ps.setObject(3, contactId);
            ps.executeUpdate();
        }
        try (PreparedStatement ps = c.prepareStatement("""
                INSERT INTO sales.lead_scores (id, tenant_id, lead_id, contact_id, score, model_version)
                VALUES (?, ?, ?, ?, ?, 'v1-test')""")) {
            ps.setObject(1, scoreId);
            ps.setObject(2, tenantId);
            ps.setObject(3, leadId);
            ps.setObject(4, contactId);
            ps.setShort(5, score);
            ps.executeUpdate();
        }
    }
}
