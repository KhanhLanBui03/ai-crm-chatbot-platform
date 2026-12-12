package com.thesis.crm.platform.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record TenantDetailAdminDto(
        UUID id,
        String companyName,
        String slug,
        String contactEmail,
        String phone,
        String industry,
        String status,
        String suspendedReason,
        String suspendedAt,
        Instant createdAt,
        String planCode,
        String planName,
        String subscriptionStatus,
        Instant periodStart,
        Instant periodEnd,
        boolean autoRenew,
        long userCount,
        int maxUsers,
        long conversationCount,
        int conversationQuota,
        long tokenUsed,
        long aiTokenQuota,
        long documentCount,
        int maxDocuments,
        List<MemberSummary> members,
        List<RecentTransaction> recentTransactions
) {
    public record MemberSummary(
            UUID id,
            String fullName,
            String email,
            String status,
            Instant lastLoginAt
    ) {}

    public record RecentTransaction(
            UUID id,
            String orderCode,
            String planCode,
            long amountVnd,
            String status,
            Instant createdAt,
            Instant paidAt
    ) {}
}
