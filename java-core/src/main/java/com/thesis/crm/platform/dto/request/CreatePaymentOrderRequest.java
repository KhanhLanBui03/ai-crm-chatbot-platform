package com.thesis.crm.platform.dto.request;

import jakarta.validation.constraints.NotBlank;

public record CreatePaymentOrderRequest(
        @NotBlank(message = "Mã gói dịch vụ không được để trống")
        String planCode
) {}
