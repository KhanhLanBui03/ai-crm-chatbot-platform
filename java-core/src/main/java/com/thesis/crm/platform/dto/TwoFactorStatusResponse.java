package com.thesis.crm.platform.dto;

public record TwoFactorStatusResponse(
        boolean enabled,
        String enabledAt
) {}
