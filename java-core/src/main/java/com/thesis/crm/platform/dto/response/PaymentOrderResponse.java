package com.thesis.crm.platform.dto.response;

import java.util.UUID;

public record PaymentOrderResponse(
        UUID id,
        String orderCode,
        String planCode,
        String planName,
        long amountVnd,
        String status,
        String bankCode,
        String accountNumber,
        String accountName,
        String transferContent,
        String qrUrl,
        String expiresAt,
        String paidAt,
        String createdAt,
        boolean devSimulateEnabled
) {}
