package com.thesis.crm.platform.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record DangNhapRequest(
        @NotBlank(message = "Email không được để trống")
        @Email(message = "Email không đúng định dạng")
        String email,

        @NotBlank(message = "Mật khẩu không được để trống")
        String password,

        Boolean rememberMe
) {
    public DangNhapRequest(String email, String password) {
        this(email, password, true);
    }
}
