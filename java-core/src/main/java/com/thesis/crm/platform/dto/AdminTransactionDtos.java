package com.thesis.crm.platform.dto;

import com.thesis.crm.common.response.PageResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import java.util.UUID;

public final class AdminTransactionDtos {

    private AdminTransactionDtos() {
    }

    public record ExtendTrialRequest(
            @Min(value = 1, message = "Số ngày gia hạn tối thiểu 1 ngày.")
            @Max(value = 90, message = "Số ngày gia hạn tối đa 90 ngày.")
            int days
    ) {}

    public record AdminChangePlanRequest(
            @NotBlank(message = "Mã gói không được để trống.")
            String planCode,
            @Min(value = 1, message = "Số tháng tối thiểu 1.")
            @Max(value = 24, message = "Số tháng tối đa 24.")
            int months
    ) {}

    public record ConfirmTransactionRequest(String note) {}

    public record AdminTransactionItem(
            UUID id,
            UUID tenantId,
            String tenantName,
            String orderCode,
            String planCode,
            long amountVnd,
            String status,
            String provider,
            String bankCode,
            String gatewayReference,
            Instant expiresAt,
            Instant paidAt,
            Instant createdAt
    ) {}

    public record AdminTransactionSummary(
            long tongDaThuVnd,
            long soGiaoDichThanhCong,
            long soGiaoDichCho,
            PageResponse<AdminTransactionItem> trang
    ) {}
}
