package com.thesis.crm.platform.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.thesis.crm.common.exception.AppException;
import com.thesis.crm.security.SecurityUtils;
import com.thesis.crm.platform.dto.*;
import com.thesis.crm.platform.entity.*;
import com.thesis.crm.platform.repository.*;
import com.thesis.crm.security.JwtTokenProvider;
import com.thesis.crm.security.TenantContextExecutor;
import jakarta.persistence.EntityManager;
import org.hibernate.Session;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.PreparedStatement;
import java.text.Normalizer;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.regex.Pattern;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final short MAX_FAILED_LOGIN_ATTEMPTS = 5;
    private static final Duration LOCK_DURATION = Duration.ofMinutes(15);
    private static final short MAX_OTP_ATTEMPTS = 5;
    // Bo sinh ngau nhien AN TOAN mat ma cho OTP — khong dung `new Random()` (mam tu dong ho, doan duoc)
    private static final java.security.SecureRandom OTP_RANDOM = new java.security.SecureRandom();
    private static final Pattern NONLATIN = Pattern.compile("[^\\w-]");
    private static final Pattern WHITESPACE = Pattern.compile("[\\s]");

    private final TenantRepository tenantRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserRoleRepository userRoleRepository;
    private final SubscriptionPlanRepository subscriptionPlanRepository;
    private final TenantSubscriptionRepository tenantSubscriptionRepository;
    private final UsageRecordRepository usageRecordRepository;
    private final TenantContextExecutor tenantContextExecutor;
    private final EntityManager entityManager;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final EmailService emailService;
    private final TotpService totpService;

    public AuthService(
            TenantRepository tenantRepository,
            UserRepository userRepository,
            RoleRepository roleRepository,
            UserRoleRepository userRoleRepository,
            SubscriptionPlanRepository subscriptionPlanRepository,
            TenantSubscriptionRepository tenantSubscriptionRepository,
            UsageRecordRepository usageRecordRepository,
            TenantContextExecutor tenantContextExecutor,
            EntityManager entityManager,
            PasswordEncoder passwordEncoder,
            JwtTokenProvider jwtTokenProvider,
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            EmailService emailService,
            TotpService totpService) {
        this.tenantRepository = tenantRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.userRoleRepository = userRoleRepository;
        this.subscriptionPlanRepository = subscriptionPlanRepository;
        this.tenantSubscriptionRepository = tenantSubscriptionRepository;
        this.usageRecordRepository = usageRecordRepository;
        this.tenantContextExecutor = tenantContextExecutor;
        this.entityManager = entityManager;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.emailService = emailService;
        this.totpService = totpService;
    }

    public void guiOtp(SendOtpRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase();

        if ("REGISTER".equalsIgnoreCase(req.purpose()) && userRepository.existsByEmailAcrossSystem(normalizedEmail)) {
            throw new AppException("Địa chỉ thư này đã đăng ký một doanh nghiệp. Đăng nhập hoặc dùng thư khác.", HttpStatus.CONFLICT);
        }

        // Sinh mã OTP 6 số bằng bộ sinh ngẫu nhiên an toàn mật mã (xem OTP_RANDOM).
        int randomPin = 100000 + OTP_RANDOM.nextInt(900000);
        String otpCode = String.valueOf(randomPin);

        String purpose = req.purpose() != null ? req.purpose().toLowerCase() : "register";
        String redisKey = "otp:" + purpose + ":" + normalizedEmail;
        redisTemplate.opsForValue().set(redisKey, otpCode, Duration.ofMinutes(5));
        // Mã mới thì xoá bộ đếm số lần nhập sai của lần trước
        redisTemplate.delete("otp:fail:" + purpose + ":" + normalizedEmail);

        // KHÔNG ghi mã OTP ra log — ai đọc được log sẽ qua mặt được bước xác thực.
        log.info("Đã gửi OTP mục đích {} tới {}", purpose, normalizedEmail);

        if ("forgot_password".equalsIgnoreCase(purpose)) {
            emailService.guiOtpQuenMatKhau(normalizedEmail, otpCode);
        } else {
            String company = req.companyName() != null && !req.companyName().isBlank() ? req.companyName() : "Doanh nghiệp của bạn";
            emailService.guiOtpDangKy(normalizedEmail, otpCode, company);
        }
    }

    public VerifyOtpResult xacThucOtp(VerifyOtpRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase();
        String purpose = req.purpose() != null ? req.purpose().toLowerCase() : "forgot_password";
        // Kiểm mã: đúng thì xoá, sai thì đếm và chặn khi quá nhiều lần (xem kiemOtpHoacNem).
        kiemOtpHoacNem(purpose, normalizedEmail, req.otpCode());

        String resetToken = null;
        if ("forgot_password".equalsIgnoreCase(purpose)) {
            resetToken = UUID.randomUUID().toString();
            String tokenKey = "auth:reset_password:" + resetToken;
            redisTemplate.opsForValue().set(tokenKey, normalizedEmail, Duration.ofMinutes(15));
            log.info("Đã tạo mã đặt lại mật khẩu cho {}", normalizedEmail);
        }

        return new VerifyOtpResult(true, resetToken);
    }

    /**
     * Kiểm tra mã OTP: khớp thì xoá mã và bộ đếm sai; sai thì tăng bộ đếm và huỷ luôn mã khi chạm
     * {@link #MAX_OTP_ATTEMPTS} (ngăn dò 6 chữ số qua API — rate limit của Gateway chỉ giới hạn theo
     * giây, không đủ cho một mã sống 5 phút, 900.000 khả năng).
     * Dùng chung cho đăng ký và quên mật khẩu: một chỗ sửa thì cả hai cùng được vá.
     */
    private void kiemOtpHoacNem(String purpose, String email, String otpNhap) {
        String otpKey = "otp:" + purpose + ":" + email;
        String failKey = "otp:fail:" + purpose + ":" + email;
        String savedOtp = redisTemplate.opsForValue().get(otpKey);

        boolean khop = savedOtp != null && otpNhap != null && savedOtp.equals(otpNhap.trim());
        if (khop) {
            redisTemplate.delete(otpKey);
            redisTemplate.delete(failKey);
            return;
        }

        // Sai: đếm. Lần đầu tạo khoá đếm thì gắn hạn sống 5 phút để Redis tự dọn.
        Long soLanSai = redisTemplate.opsForValue().increment(failKey);
        if (soLanSai != null && soLanSai == 1L) {
            redisTemplate.expire(failKey, Duration.ofMinutes(5));
        }
        if (soLanSai != null && soLanSai >= MAX_OTP_ATTEMPTS) {
            redisTemplate.delete(otpKey); // huỷ mã: không cho dò tiếp
        }
        throw new AppException("Mã OTP không chính xác hoặc đã hết hạn (5 phút). Vui lòng thử lại.", HttpStatus.BAD_REQUEST);
    }

    @Transactional
    public DangKyResult dangKy(DangKyRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase();

        if (userRepository.existsByEmailAcrossSystem(normalizedEmail)) {
            throw new AppException("Địa chỉ thư này đã đăng ký một doanh nghiệp. Đăng nhập hoặc dùng thư khác.", HttpStatus.CONFLICT);
        }

        if (req.acceptedTerms() == null || !req.acceptedTerms()) {
            throw new AppException("Cần đồng ý điều khoản trước khi tạo tài khoản.", HttpStatus.UNPROCESSABLE_ENTITY);
        }

        // LUÔN xác thực OTP. Trước đây thiếu OTP vẫn tạo được tài khoản — gọi thẳng API là bỏ qua
        // được cả bước xác thực thư, đăng ký hộ bằng email người khác. `otpCode` nay là trường bắt
        // buộc (DangKyRequest); chỗ này chốt lại ở phía máy chủ.
        kiemOtpHoacNem("register", normalizedEmail, req.otpCode());

        String baseSlug = toSlug(req.companyName());
        String slug = baseSlug;
        int count = 1;
        while (tenantRepository.isSlugTaken(slug)) {
            slug = baseSlug + "-" + count++;
        }

        UUID newTenantId = UUID.randomUUID();
        String passwordHash = passwordEncoder.encode(req.password());

        // Gọi hàm SECURITY DEFINER — bypass RLS hoàn toàn.
        // Giống find_login_identity dùng cho đăng nhập, hàm register_tenant chạy bằng
        // quyền crm_owner, không bị ảnh hưởng bởi app.tenant_id chưa đặt trên phiên.
        Session session = entityManager.unwrap(Session.class);
        final String finalSlug = slug;
        Object[] result = session.doReturningWork(connection -> {
            try (PreparedStatement ps = connection.prepareStatement(
                    "SELECT tenant_id, tenant_slug, user_id, user_email " +
                    "FROM platform.register_tenant(?, ?, ?, ?, ?, ?, ?, ?)")) {
                ps.setObject(1, newTenantId);
                ps.setString(2, req.companyName().trim());
                ps.setString(3, finalSlug);
                ps.setString(4, normalizedEmail);
                ps.setString(5, passwordHash);
                ps.setString(6, req.fullName().trim());
                ps.setString(7, req.industry());
                ps.setString(8, req.timezone());
                try (var rs = ps.executeQuery()) {
                    if (rs.next()) {
                        return new Object[]{
                            rs.getObject("tenant_id", UUID.class),
                            rs.getString("tenant_slug"),
                            rs.getObject("user_id", UUID.class),
                            rs.getString("user_email")
                        };
                    }
                    throw new RuntimeException("register_tenant không trả về kết quả");
                }
            }
        });

        UUID tenantId = (UUID) result[0];
        String tenantSlug = (String) result[1];
        UUID userId = (UUID) result[2];
        String userEmail = (String) result[3];

        String verifyToken = UUID.randomUUID().toString();
        redisTemplate.opsForValue().set("auth:email_verify:" + verifyToken, userId.toString(), Duration.ofHours(24));
        log.info("Đã tạo liên kết xác thực thư cho {}", normalizedEmail);

        return new DangKyResult(tenantId, tenantSlug, userEmail, false);
    }

    @Transactional
    public KetQuaDangNhap dangNhap(DangNhapRequest req, HttpServletResponse response) {
        return dangNhap(req, response, null);
    }

    @Transactional
    public KetQuaDangNhap dangNhap(DangNhapRequest req, HttpServletResponse response, String clientType) {
        String normalizedEmail = req.email().trim().toLowerCase();

        LoginIdentityProjection identity = userRepository.findLoginIdentity(normalizedEmail)
                .orElseThrow(() -> new AppException("Email hoặc mật khẩu không chính xác.", HttpStatus.UNAUTHORIZED));

        Instant now = Instant.now();
        if (identity.getLocked_until() != null && identity.getLocked_until().isAfter(now)) {
            throw new AppException("Tài khoản bị khóa tạm thời sau nhiều lần sai mật khẩu. Vui lòng thử lại sau.", HttpStatus.LOCKED);
        }

        if (!passwordEncoder.matches(req.password(), identity.getPassword_hash())) {
            short newFailCount = (short) ((identity.getFailed_login_count() != null ? identity.getFailed_login_count() : 0) + 1);
            Instant lockedUntil = null;
            if (newFailCount >= MAX_FAILED_LOGIN_ATTEMPTS) {
                lockedUntil = now.plus(LOCK_DURATION);
            }
            userRepository.updateFailedLogin(identity.getUser_id(), newFailCount, lockedUntil);

            if (lockedUntil != null) {
                throw new AppException("Tài khoản bị khóa tạm thời 15 phút do nhập sai mật khẩu 5 lần.", HttpStatus.LOCKED);
            }
            throw new AppException("Email hoặc mật khẩu không chính xác.", HttpStatus.UNAUTHORIZED);
        }

        // Đặt ngữ cảnh tenant để PostgreSQL mở khoá RLS cho các câu lệnh phía sau (gần nhất là
        // `findById` bên dưới và truy vấn vai trò trong `hoanTatDangNhap`).
        //
        // Khối này trước đây nằm TRƯỚC khi kiểm mật khẩu. Nhánh `else` mở cờ
        // `app.is_platform_admin` — cờ mà 7 policy RLS dùng để bỏ qua cách ly tenant — nên chỉ cần
        // GỬI thử một lượt đăng nhập bằng email của tài khoản scope PLATFORM với mật khẩu SAI là
        // cờ đã được đặt lên kết nối đang dùng, không cần biết mật khẩu. Dời xuống sau khi mật khẩu
        // đã đúng thì chỉ người thật sự là chủ tài khoản mới mở được cờ đó.
        //
        // Dời được vì ba lệnh trên đường sai-mật-khẩu — `update_failed_login`, `reset_failed_login`,
        // `activate_user` — đều là hàm SECURITY DEFINER nên không cần ngữ cảnh RLS.
        if (identity.getTenant_id() != null) {
            tenantContextExecutor.setTenantContext(identity.getTenant_id());
        } else {
            tenantContextExecutor.setPlatformAdminContext();
        }

        if ("DISABLED".equalsIgnoreCase(identity.getStatus())) {
            throw new AppException("Tài khoản của bạn đã bị vô hiệu hóa.", HttpStatus.FORBIDDEN);
        }

        if ("PENDING".equalsIgnoreCase(identity.getStatus())) {
            userRepository.activateUser(identity.getUser_id(), now);
        }

        userRepository.resetFailedLoginAndSetLastLogin(identity.getUser_id(), now);

        boolean rememberMe = req.rememberMe() == null || req.rememberMe();
        User user = userRepository.findById(identity.getUser_id()).orElse(null);
        if (user != null && user.isTotpEnabled() && user.getTotpSecret() != null && !user.getTotpSecret().isBlank()) {
            String mfaToken = UUID.randomUUID().toString();
            try {
                String mfaJson = objectMapper.writeValueAsString(Map.of(
                        "userId", identity.getUser_id().toString(),
                        "tenantId", identity.getTenant_id() != null ? identity.getTenant_id().toString() : "",
                        "email", normalizedEmail,
                        "scope", identity.getScope(),
                        "clientType", clientType != null ? clientType : "",
                        "rememberMe", String.valueOf(rememberMe)
                ));
                redisTemplate.opsForValue().set("auth:mfa:" + mfaToken, mfaJson, Duration.ofMinutes(5));
            } catch (Exception e) {
                throw new AppException("Không thể khởi tạo phiên xác thực 2 bước.", HttpStatus.INTERNAL_SERVER_ERROR);
            }
            return KetQuaDangNhap.mfaChallenge(mfaToken);
        }

        return hoanTatDangNhap(
                identity.getUser_id(),
                identity.getTenant_id(),
                normalizedEmail,
                identity.getScope(),
                clientType,
                rememberMe,
                response
        );
    }

    @Transactional
    public KetQuaDangNhap xacThucDangNhap2fa(VerifyLogin2faRequest req, HttpServletResponse response, String clientType) {
        String mfaKey = "auth:mfa:" + req.mfaToken().trim();
        String failKey = "auth:mfa:fail:" + req.mfaToken().trim();
        String raw = redisTemplate.opsForValue().get(mfaKey);
        if (raw == null || raw.isBlank()) {
            throw new AppException("Phiên xác thực 2 bước đã hết hạn. Vui lòng đăng nhập lại.", HttpStatus.UNAUTHORIZED);
        }

        Map<String, String> session;
        try {
            session = objectMapper.readValue(raw, new TypeReference<Map<String, String>>() {});
        } catch (Exception e) {
            throw new AppException("Phiên xác thực 2 bước không hợp lệ.", HttpStatus.UNAUTHORIZED);
        }

        UUID userId = UUID.fromString(session.get("userId"));
        String tenantStr = session.get("tenantId");
        UUID tenantId = (tenantStr != null && !tenantStr.isBlank()) ? UUID.fromString(tenantStr) : null;
        String email = session.get("email");
        String scope = session.get("scope");
        String effectiveClient = (clientType != null && !clientType.isBlank()) ? clientType : session.get("clientType");

        if (tenantId != null) {
            tenantContextExecutor.setTenantContext(tenantId);
        } else {
            tenantContextExecutor.setPlatformAdminContext();
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException("Không tìm thấy tài khoản.", HttpStatus.UNAUTHORIZED));

        if (!user.isTotpEnabled() || user.getTotpSecret() == null || user.getTotpSecret().isBlank()) {
            throw new AppException("Tài khoản chưa bật xác thực 2 bước.", HttpStatus.BAD_REQUEST);
        }

        Long matchedStep = totpService.findMatchingStep(user.getTotpSecret(), req.code(), Instant.now().getEpochSecond());
        if (matchedStep == null) {
            Long fails = redisTemplate.opsForValue().increment(failKey);
            if (fails != null && fails == 1L) {
                redisTemplate.expire(failKey, Duration.ofMinutes(5));
            }
            if (fails != null && fails >= MAX_OTP_ATTEMPTS) {
                redisTemplate.delete(mfaKey);
                redisTemplate.delete(failKey);
            }
            throw new AppException("Mã xác thực 6 số không đúng hoặc đã hết hạn.", HttpStatus.BAD_REQUEST);
        }

        String usedKey = "auth:totp:used:" + userId + ":" + matchedStep;
        Boolean firstUse = redisTemplate.opsForValue().setIfAbsent(usedKey, "1", Duration.ofSeconds(90));
        if (!Boolean.TRUE.equals(firstUse)) {
            throw new AppException("Mã xác thực này đã được sử dụng, vui lòng đợi mã mới.", HttpStatus.BAD_REQUEST);
        }

        redisTemplate.delete(mfaKey);
        redisTemplate.delete(failKey);

        boolean rememberMe = !"false".equalsIgnoreCase(session.get("rememberMe"));
        return hoanTatDangNhap(userId, tenantId, email, scope, effectiveClient, rememberMe, response);
    }

    private KetQuaDangNhap hoanTatDangNhap(
            UUID userId,
            UUID tenantId,
            String normalizedEmail,
            String scope,
            String clientType,
            boolean rememberMe,
            HttpServletResponse response) {
        List<Role> roles = tenantId != null
                ? roleRepository.findRolesByUserId(userId)
                : List.of();
        String accessToken = jwtTokenProvider.generateAccessToken(
                userId,
                tenantId,
                normalizedEmail,
                scope,
                roles
        );

        Duration refreshTtl = rememberMe ? Duration.ofDays(30) : Duration.ofHours(24);
        String refreshToken = jwtTokenProvider.createRefreshToken(userId, tenantId, refreshTtl);

        Cookie cookie = new Cookie("refresh_token", refreshToken);
        cookie.setHttpOnly(true);
        cookie.setSecure(false);
        cookie.setPath("/api/v1/auth");
        cookie.setMaxAge(rememberMe ? (int) refreshTtl.toSeconds() : -1);
        response.addCookie(cookie);

        NguoiDungHienTaiDto userInfo = buildUserInfo(userId, tenantId, normalizedEmail, roles);
        String mobileRefresh = "mobile".equalsIgnoreCase(clientType) ? refreshToken : null;

        return new KetQuaDangNhap(accessToken, userInfo, mobileRefresh);
    }

    @Transactional
    public void xacThucThu(String token) {
        if (token == null || token.isBlank()) {
            throw new AppException("Liên kết xác thực đã hết hạn hoặc đã được dùng.", HttpStatus.GONE);
        }
        String key = "auth:email_verify:" + token.trim();
        String userIdStr = redisTemplate.opsForValue().get(key);
        if (userIdStr == null || userIdStr.isBlank()) {
            throw new AppException("Liên kết xác thực đã hết hạn hoặc đã được dùng.", HttpStatus.GONE);
        }
        redisTemplate.delete(key);
        userRepository.verifyEmail(UUID.fromString(userIdStr));
    }

    public void guiLaiThuXacThuc(String email) {
        if (email == null || email.isBlank()) {
            return;
        }
        String normalizedEmail = email.trim().toLowerCase();
        userRepository.findLoginIdentity(normalizedEmail).ifPresent(identity -> {
            String verifyToken = UUID.randomUUID().toString();
            redisTemplate.opsForValue().set("auth:email_verify:" + verifyToken, identity.getUser_id().toString(), Duration.ofHours(24));
            log.info("Đã tạo lại liên kết xác thực thư cho {}", normalizedEmail);
        });
    }

    public void quenMatKhau(ForgotPasswordRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase();
        guiOtp(new SendOtpRequest(normalizedEmail, null, "FORGOT_PASSWORD"));
    }

    @Transactional
    public void datLaiMatKhau(ResetPasswordRequest req) {
        String normalizedEmail = req.email() != null ? req.email().trim().toLowerCase() : null;

        // Trường hợp 1: Sử dụng Token đặt lại mật khẩu từ liên kết email
        if (req.token() != null && !req.token().isBlank()) {
            String tokenKey = "auth:reset_password:" + req.token().trim();
            String emailFromRedis = redisTemplate.opsForValue().get(tokenKey);
            if (emailFromRedis == null || emailFromRedis.isBlank()) {
                throw new AppException("Mã đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.", HttpStatus.GONE);
            }
            normalizedEmail = emailFromRedis.trim().toLowerCase();
            redisTemplate.delete(tokenKey);
        } else if (req.otpCode() != null && !req.otpCode().isBlank() && normalizedEmail != null) {
            // Trường hợp 2: Sử dụng mã xác thực OTP 6 số (có đếm số lần sai như lúc đăng ký)
            kiemOtpHoacNem("forgot_password", normalizedEmail, req.otpCode());
        } else {
            throw new AppException("Vui lòng cung cấp mã OTP hoặc mã đặt lại mật khẩu hợp lệ.", HttpStatus.BAD_REQUEST);
        }

        if (normalizedEmail == null || normalizedEmail.isBlank()) {
            throw new AppException("Email không hợp lệ.", HttpStatus.BAD_REQUEST);
        }

        String passwordHash = passwordEncoder.encode(req.newPassword());
        boolean updated = userRepository.resetPasswordByEmail(normalizedEmail, passwordHash);
        if (!updated) {
            throw new AppException("Không tìm thấy tài khoản tương ứng với email này.", HttpStatus.NOT_FOUND);
        }
        log.info("🔒 Đã đặt lại mật khẩu thành công cho tài khoản: {}", normalizedEmail);
    }

    @Transactional(readOnly = true)
    public TokenRefreshResult lamMoiToken(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            throw new AppException("Chưa đăng nhập hoặc phiên làm việc đã hết hạn.", HttpStatus.UNAUTHORIZED);
        }
        String key = "auth:refresh:" + refreshToken.trim();
        String sessionJson = redisTemplate.opsForValue().get(key);
        if (sessionJson == null || sessionJson.isBlank()) {
            throw new AppException("Phiên làm việc không tồn tại hoặc đã hết hạn.", HttpStatus.UNAUTHORIZED);
        }

        try {
            Map<String, String> data = objectMapper.readValue(sessionJson, new TypeReference<Map<String, String>>() {});
            UUID userId = UUID.fromString(data.get("userId"));
            UUID tenantId = data.containsKey("tenantId") && data.get("tenantId") != null
                    ? UUID.fromString(data.get("tenantId"))
                    : null;

            if (tenantId != null) {
                tenantContextExecutor.setTenantContext(tenantId);
            }

            User user = null;
            if (tenantId != null) {
                user = userRepository.findById(userId).orElse(null);
            }
            if (user != null && "DISABLED".equalsIgnoreCase(user.getStatus())) {
                throw new AppException("Tài khoản của bạn đã bị vô hiệu hóa.", HttpStatus.FORBIDDEN);
            }

            List<Role> roles = tenantId != null ? roleRepository.findRolesByUserId(userId) : List.of();
            String email = user != null ? user.getEmail() : "admin@platform.vn";
            String scope = user != null ? user.getScope() : (tenantId == null ? "PLATFORM" : "TENANT");
            String newAccessToken = jwtTokenProvider.generateAccessToken(
                    userId,
                    tenantId,
                    email,
                    scope,
                    roles
            );

            return new TokenRefreshResult(newAccessToken);
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            log.error("Lỗi khi giải mã phiên làm mới", e);
            throw new AppException("Phiên làm việc không hợp lệ.", HttpStatus.UNAUTHORIZED);
        }
    }

    public void dangXuat(String refreshToken, HttpServletResponse response) {
        if (refreshToken != null && !refreshToken.isBlank()) {
            redisTemplate.delete("auth:refresh:" + refreshToken.trim());
        }
        Cookie cookie = new Cookie("refresh_token", "");
        cookie.setHttpOnly(true);
        cookie.setSecure(false);
        cookie.setPath("/api/v1/auth");
        cookie.setMaxAge(0);
        response.addCookie(cookie);
    }

    @Transactional(readOnly = true)
    public TwoFactorStatusResponse layTrangThai2fa(UUID userId, UUID tenantId) {
        setRlsForUser(tenantId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException("Không tìm thấy tài khoản.", HttpStatus.NOT_FOUND));
        return new TwoFactorStatusResponse(
                user.isTotpEnabled(),
                user.getTotpEnabledAt() != null ? user.getTotpEnabledAt().toString() : null
        );
    }

    @Transactional(readOnly = true)
    public TwoFactorSetupResponse batDauCaiDat2fa(UUID userId, UUID tenantId) {
        setRlsForUser(tenantId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException("Không tìm thấy tài khoản.", HttpStatus.NOT_FOUND));
        String secret = totpService.generateSecret();
        redisTemplate.opsForValue().set("auth:2fa:setup:" + userId, secret, Duration.ofMinutes(10));
        String issuer = "AI CRM";
        String uri = totpService.buildOtpAuthUri(issuer, user.getEmail(), secret);
        String qrDataUrl = totpService.generateQrPngDataUrl(uri);
        return new TwoFactorSetupResponse(secret, uri, qrDataUrl, issuer, user.getEmail());
    }

    @Transactional
    public TwoFactorStatusResponse kichHoat2fa(UUID userId, UUID tenantId, String code) {
        setRlsForUser(tenantId);
        String setupKey = "auth:2fa:setup:" + userId;
        String secret = redisTemplate.opsForValue().get(setupKey);
        if (secret == null || secret.isBlank()) {
            throw new AppException("Phiên thiết lập 2FA đã hết hạn. Vui lòng tạo lại mã QR mới.", HttpStatus.BAD_REQUEST);
        }

        Long matchedStep = totpService.findMatchingStep(secret, code, Instant.now().getEpochSecond());
        if (matchedStep == null) {
            throw new AppException("Mã 6 số từ Authenticator không chính xác.", HttpStatus.BAD_REQUEST);
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException("Không tìm thấy tài khoản.", HttpStatus.NOT_FOUND));
        Instant now = Instant.now();
        user.setTotpSecret(secret);
        user.setTotpEnabled(true);
        user.setTotpEnabledAt(now);
        user.setUpdatedAt(now);
        userRepository.save(user);
        redisTemplate.delete(setupKey);

        return new TwoFactorStatusResponse(true, now.toString());
    }

    @Transactional
    public TwoFactorStatusResponse tat2fa(UUID userId, UUID tenantId, String code) {
        setRlsForUser(tenantId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException("Không tìm thấy tài khoản.", HttpStatus.NOT_FOUND));
        if (!user.isTotpEnabled() || user.getTotpSecret() == null) {
            return new TwoFactorStatusResponse(false, null);
        }

        Long matchedStep = totpService.findMatchingStep(user.getTotpSecret(), code, Instant.now().getEpochSecond());
        if (matchedStep == null) {
            throw new AppException("Mã 6 số không chính xác nên chưa thể tắt 2FA.", HttpStatus.BAD_REQUEST);
        }

        user.setTotpSecret(null);
        user.setTotpEnabled(false);
        user.setTotpEnabledAt(null);
        user.setUpdatedAt(Instant.now());
        userRepository.save(user);

        return new TwoFactorStatusResponse(false, null);
    }

    /**
     * Đặt ngữ cảnh RLS cho người dùng đang đăng nhập (dùng ở {@code /me} và ba phương thức 2FA).
     *
     * <p>Cổng cấp cờ {@code app.is_platform_admin} phải TƯỜNG MINH theo vai trò đã xác thực, KHÔNG
     * suy ra từ "thiếu tenant". Trước 06/12/2026 hàm này cấp cờ chỉ vì {@code tenantId == null};
     * cổng thật ({@code role == PLATFORM_ADMIN}) nằm ở {@code TenantRlsFilter}, mà filter đã bị gỡ
     * cùng ngày. Để nguyên thì bất kỳ token thiếu claim {@code tenant_id} — vì lỗi phát hành, vì
     * đường mã mới, vì gì cũng vậy — đều được nâng thành quyền xem liên tenant. Cờ này là thứ các
     * policy RLS dùng để BỎ QUA cách ly tenant nên không được cấp theo suy luận.
     */
    private void setRlsForUser(UUID tenantId) {
        if (tenantId != null) {
            tenantContextExecutor.setTenantContext(tenantId);
            return;
        }
        if (!"PLATFORM_ADMIN".equalsIgnoreCase(SecurityUtils.getCurrentRole())) {
            throw new AppException(
                    "Tài khoản này không thuộc doanh nghiệp nào nên không dùng được chức năng của doanh nghiệp.",
                    HttpStatus.FORBIDDEN);
        }
        tenantContextExecutor.setPlatformAdminContext();
    }

    @Transactional(readOnly = true)
    public NguoiDungHienTaiDto layHoSoCuaToi(UUID userId, UUID tenantId) {
        // Đặt ngữ cảnh RLS TRƯỚC mọi truy vấn, lấy tenant từ JWT đã xác thực — KHÔNG suy ra từ
        // findById (findById cần có ngữ cảnh thì mới chạy đúng). Đây là gốc của finding #3: bản cũ
        // đọc trước khi có ngữ cảnh và dựa vào filter (mức session, thường khác kết nối) nên findById
        // lúc được lúc không; khi hỏng thì tenantId bị suy ra là null ⇒ người dùng tenant bị coi
        // nhầm là PLATFORM_ADMIN. Giờ ngữ cảnh đặt transaction-local trên đúng kết nối → ổn định.
        setRlsForUser(tenantId);
        User user = userRepository.findById(userId).orElse(null);
        String email = user != null ? user.getEmail() : "admin@platform.vn";
        List<Role> roles = tenantId != null ? roleRepository.findRolesByUserId(userId) : List.of();
        return buildUserInfo(userId, tenantId, email, roles);
    }

    private NguoiDungHienTaiDto buildUserInfo(UUID userId, UUID tenantId, String email, List<Role> roles) {
        User user = null;
        try {
            user = userRepository.findById(userId).orElse(null);
        } catch (Exception ignored) {}
        String fullName = user != null ? user.getFullName() : (tenantId == null ? "Quản trị viên Hệ thống" : email);

        String tenantName = "Doanh nghiệp";
        String planName = "Trial";

        if (tenantId != null) {
            Optional<Tenant> tenantOpt = tenantRepository.findById(tenantId);
            if (tenantOpt.isPresent()) {
                tenantName = tenantOpt.get().getName();
            }

            Optional<TenantSubscription> subOpt = tenantSubscriptionRepository.findFirstByTenantIdOrderByCreatedAtDesc(tenantId);
            if (subOpt.isPresent()) {
                Optional<SubscriptionPlan> planOpt = subscriptionPlanRepository.findById(subOpt.get().getPlanId());
                if (planOpt.isPresent()) {
                    planName = planOpt.get().getName();
                }
            }
        } else {
            tenantName = "Nền tảng CRM AI";
            planName = "Platform";
        }

        String primaryRole = tenantId == null ? "PLATFORM_ADMIN" : "AGENT";
        Set<String> allPermissions = new HashSet<>();
        if (tenantId == null) {
            allPermissions.addAll(List.of(
                    "platform.tenants.read",
                    "platform.tenants.write",
                    "platform.plans.read",
                    "platform.plans.write",
                    "platform.ai-usage.read",
                    "platform.audit.read"
            ));
        }
        for (Role role : roles) {
            if ("TENANT_ADMIN".equalsIgnoreCase(role.getCode()) || "PLATFORM_ADMIN".equalsIgnoreCase(role.getCode())) {
                primaryRole = role.getCode();
            }
            if (role.getPermissions() != null) {
                try {
                    List<String> perms = objectMapper.readValue(role.getPermissions(), new TypeReference<List<String>>() {});
                    allPermissions.addAll(perms);
                } catch (Exception ignored) {}
            }
        }

        return new NguoiDungHienTaiDto(
                userId,
                fullName,
                email,
                primaryRole,
                new ArrayList<>(allPermissions),
                tenantName,
                planName,
                user != null && user.isTotpEnabled()
        );
    }

    private String toSlug(String input) {
        String nowhitespace = WHITESPACE.matcher(input.trim()).replaceAll("-");
        String normalized = Normalizer.normalize(nowhitespace, Normalizer.Form.NFD);
        String slug = Pattern.compile("\\p{InCombiningDiacriticalMarks}+").matcher(normalized).replaceAll("");
        slug = slug.replaceAll("đ", "d").replaceAll("Đ", "d");
        slug = NONLATIN.matcher(slug).replaceAll("");
        slug = slug.replaceAll("-+", "-").replaceAll("^-|-$", "").toLowerCase();
        return slug.length() > 50 ? slug.substring(0, 50) : slug;
    }
}
