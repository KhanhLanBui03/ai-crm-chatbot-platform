package com.thesis.crm.platform.dto;

public record TwoFactorSetupResponse(
        String secret,
        String otpauthUri,
        String qrDataUrl,
        String issuer,
        String accountEmail
) {}
