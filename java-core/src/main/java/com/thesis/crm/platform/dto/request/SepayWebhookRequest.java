package com.thesis.crm.platform.dto.request;

public record SepayWebhookRequest(
        Long id,
        String gateway,
        String transactionDate,
        String accountNumber,
        String subAccount,
        String code,
        String content,
        String transferType,
        Long transferAmount,
        Long accumulated,
        String referenceCode,
        String description
) {}
