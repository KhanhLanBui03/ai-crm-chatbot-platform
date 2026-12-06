package com.thesis.crm.platform.controller;

import com.thesis.crm.common.response.ApiResponse;
import com.thesis.crm.platform.dto.*;
import com.thesis.crm.platform.service.AuthService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/auth/send-otp")
    public ResponseEntity<ApiResponse<Void>> sendOtp(@Valid @RequestBody SendOtpRequest request) {
        authService.guiOtp(request);
        return ResponseEntity.ok(ApiResponse.ok(null));
    }

    @PostMapping("/auth/verify-otp")
    public ResponseEntity<ApiResponse<VerifyOtpResult>> verifyOtp(@Valid @RequestBody VerifyOtpRequest request) {
        VerifyOtpResult result = authService.xacThucOtp(request);
        return ResponseEntity.ok(ApiResponse.ok(result));
    }

    @PostMapping("/auth/register")
    public ResponseEntity<ApiResponse<DangKyResult>> register(@Valid @RequestBody DangKyRequest request) {
        DangKyResult result = authService.dangKy(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(result));
    }

    @PostMapping("/auth/login")
    public ResponseEntity<ApiResponse<KetQuaDangNhap>> login(
            @Valid @RequestBody DangNhapRequest request,
            @RequestHeader(name = "X-Client-Type", required = false) String clientType,
            HttpServletResponse response) {
        KetQuaDangNhap result = authService.dangNhap(request, response, clientType);
        return ResponseEntity.ok(ApiResponse.ok(result));
    }

    @PostMapping("/auth/login/verify-2fa")
    public ResponseEntity<ApiResponse<KetQuaDangNhap>> verifyLogin2fa(
            @Valid @RequestBody VerifyLogin2faRequest request,
            @RequestHeader(name = "X-Client-Type", required = false) String clientType,
            HttpServletResponse response) {
        KetQuaDangNhap result = authService.xacThucDangNhap2fa(request, response, clientType);
        return ResponseEntity.ok(ApiResponse.ok(result));
    }

    @PostMapping("/auth/verify-email")
    public ResponseEntity<ApiResponse<Void>> verifyEmail(@RequestBody VerifyEmailRequest request) {
        authService.xacThucThu(request.token());
        return ResponseEntity.ok(ApiResponse.ok(null));
    }

    @PostMapping("/auth/resend-verification")
    public ResponseEntity<ApiResponse<Void>> resendVerification(@RequestBody ResendVerificationRequest request) {
        authService.guiLaiThuXacThuc(request.email());
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(ApiResponse.ok(null));
    }

    @PostMapping("/auth/forgot-password")
    public ResponseEntity<ApiResponse<Void>> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        authService.quenMatKhau(request);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(ApiResponse.ok(null));
    }

    @PostMapping("/auth/reset-password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.datLaiMatKhau(request);
        return ResponseEntity.ok(ApiResponse.ok(null));
    }

    @PostMapping("/auth/refresh")
    public ResponseEntity<ApiResponse<TokenRefreshResult>> refresh(
            @CookieValue(name = "refresh_token", required = false) String cookieToken,
            @RequestBody(required = false) RefreshTokenRequest body) {
        String token = (cookieToken != null && !cookieToken.isBlank())
                ? cookieToken
                : (body != null ? body.refreshToken() : null);
        TokenRefreshResult result = authService.lamMoiToken(token);
        return ResponseEntity.ok(ApiResponse.ok(result));
    }

    @PostMapping("/auth/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
            @CookieValue(name = "refresh_token", required = false) String cookieToken,
            @RequestBody(required = false) RefreshTokenRequest body,
            HttpServletResponse response) {
        String token = (cookieToken != null && !cookieToken.isBlank())
                ? cookieToken
                : (body != null ? body.refreshToken() : null);
        authService.dangXuat(token, response);
        return ResponseEntity.ok(ApiResponse.ok(null));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<NguoiDungHienTaiDto>> getMe(@AuthenticationPrincipal Jwt jwt) {
        UUID userId = UUID.fromString(jwt.getSubject());
        UUID tenantId = extractTenantId(jwt);
        NguoiDungHienTaiDto profile = authService.layHoSoCuaToi(userId, tenantId);
        return ResponseEntity.ok(ApiResponse.ok(profile));
    }

    @GetMapping("/me/2fa/status")
    public ResponseEntity<ApiResponse<TwoFactorStatusResponse>> get2faStatus(@AuthenticationPrincipal Jwt jwt) {
        UUID userId = UUID.fromString(jwt.getSubject());
        UUID tenantId = extractTenantId(jwt);
        return ResponseEntity.ok(ApiResponse.ok(authService.layTrangThai2fa(userId, tenantId)));
    }

    @PostMapping("/me/2fa/setup")
    public ResponseEntity<ApiResponse<TwoFactorSetupResponse>> setup2fa(@AuthenticationPrincipal Jwt jwt) {
        UUID userId = UUID.fromString(jwt.getSubject());
        UUID tenantId = extractTenantId(jwt);
        return ResponseEntity.ok(ApiResponse.ok(authService.batDauCaiDat2fa(userId, tenantId)));
    }

    @PostMapping("/me/2fa/enable")
    public ResponseEntity<ApiResponse<TwoFactorStatusResponse>> enable2fa(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody TwoFactorCodeRequest request) {
        UUID userId = UUID.fromString(jwt.getSubject());
        UUID tenantId = extractTenantId(jwt);
        return ResponseEntity.ok(ApiResponse.ok(authService.kichHoat2fa(userId, tenantId, request.code())));
    }

    @PostMapping("/me/2fa/disable")
    public ResponseEntity<ApiResponse<TwoFactorStatusResponse>> disable2fa(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody TwoFactorCodeRequest request) {
        UUID userId = UUID.fromString(jwt.getSubject());
        UUID tenantId = extractTenantId(jwt);
        return ResponseEntity.ok(ApiResponse.ok(authService.tat2fa(userId, tenantId, request.code())));
    }

    private static UUID extractTenantId(Jwt jwt) {
        String raw = jwt.getClaimAsString("tenant_id");
        return (raw != null && !raw.isBlank()) ? UUID.fromString(raw) : null;
    }
}
