package com.thesis.crm.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.thesis.crm.common.exception.AppException;
import com.thesis.crm.platform.dto.DangKyRequest;
import com.thesis.crm.platform.repository.*;
import com.thesis.crm.security.JwtTokenProvider;
import com.thesis.crm.security.TenantContextExecutor;
import jakarta.persistence.EntityManager;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * UC đăng ký — chốt: KHÔNG tạo được tài khoản nếu thiếu hoặc sai mã OTP. Trước đây nhánh kiểm OTP
 * nằm trong {@code if (otpCode != null ...)} nên gọi thẳng API mà bỏ trống OTP là qua được cả bước
 * xác thực thư. Hai tầng chặn: ràng buộc {@code @NotBlank} ở DTO (test 3) và kiểm phía máy chủ ở
 * {@code dangKy} (test 1, 2). Không cần Docker — chặn trước khi chạm CSDL.
 */
class AuthOtpBatBuocTest {

    private AuthService dungService(StringRedisTemplate redis, UserRepository userRepo, EntityManager em) {
        return new AuthService(
                mock(TenantRepository.class), userRepo, mock(RoleRepository.class),
                mock(UserRoleRepository.class), mock(SubscriptionPlanRepository.class),
                mock(TenantSubscriptionRepository.class), mock(UsageRecordRepository.class),
                mock(TenantContextExecutor.class), em, mock(PasswordEncoder.class),
                mock(JwtTokenProvider.class), redis, new ObjectMapper(), mock(EmailService.class),
                new TotpService());
    }

    private DangKyRequest yeuCau(String otp) {
        return new DangKyRequest("Cong ty Thu Nghiem", null, "Nguyen Van A",
                "a@thunghiem.vn", "matkhau_dai_hon_8", "Asia/Ho_Chi_Minh", true, otp);
    }

    @Test
    void dangKy_thieu_otp_thi_tu_choi_va_khong_cham_csdl() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        @SuppressWarnings("unchecked")
        ValueOperations<String, String> ops = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(ops);
        when(ops.get("otp:register:a@thunghiem.vn")).thenReturn(null); // chua gui OTP
        when(ops.increment(anyString())).thenReturn(1L);

        UserRepository userRepo = mock(UserRepository.class);
        when(userRepo.existsByEmailAcrossSystem("a@thunghiem.vn")).thenReturn(false);
        EntityManager em = mock(EntityManager.class);

        AuthService service = dungService(redis, userRepo, em);

        AppException loi = catchThrowableOfType(() -> service.dangKy(yeuCau(null)), AppException.class);
        assertThat(loi).isNotNull();
        assertThat(loi.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        // register_tenant chay qua entityManager.unwrap(Session) — khong duoc toi buoc do
        verify(em, never()).unwrap(org.mockito.ArgumentMatchers.<Class<?>>any());
    }

    @Test
    void dangKy_sai_otp_thi_tu_choi() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        @SuppressWarnings("unchecked")
        ValueOperations<String, String> ops = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(ops);
        when(ops.get("otp:register:a@thunghiem.vn")).thenReturn("111111"); // ma that
        when(ops.increment(anyString())).thenReturn(1L);

        UserRepository userRepo = mock(UserRepository.class);
        when(userRepo.existsByEmailAcrossSystem("a@thunghiem.vn")).thenReturn(false);
        EntityManager em = mock(EntityManager.class);

        AuthService service = dungService(redis, userRepo, em);

        AppException loi = catchThrowableOfType(() -> service.dangKy(yeuCau("999999")), AppException.class);
        assertThat(loi).isNotNull();
        assertThat(loi.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        verify(em, never()).unwrap(org.mockito.ArgumentMatchers.<Class<?>>any());
    }

    @Test
    void dto_rang_buoc_otpCode_notblank() {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();
            var viPham = validator.validate(yeuCau("   ")); // chi khoang trang = blank
            assertThat(viPham).anyMatch(v -> v.getPropertyPath().toString().equals("otpCode"));
        }
    }
}
