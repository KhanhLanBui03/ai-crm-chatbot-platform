package com.thesis.crm.platform.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record VerifyLogin2faRequest(
        @NotBlank(message = "Phiên xác thực 2FA không hợp lệ")
        String mfaToken,

        @NotBlank(message = "Vui lòng nhập mã xác thực 6 số")
        @Pattern(regexp = "^\\d{6}$", message = "Mã xác thực phải gồm đúng 6 chữ số")
        String code
) {}
