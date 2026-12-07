package com.thesis.crm.analytics.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Hợp đồng UC036, UC037, UC042 — khớp {@code docs/openapi/dashboard-api.yaml}. */
public final class OverviewAndFunnelDtos {

    private OverviewAndFunnelDtos() {
    }

    public record TongQuan(
            Instant updatedAt,
            long conversationsStarted,
            long conversationsResolved,
            double botResolvedRate,
            long handoffs,
            Long avgFirstResponseSeconds,
            Long avgResolutionSeconds,
            long messagesIn,
            long messagesOut,
            long leadsCreated,
            long dealsWon,
            BigDecimal dealValueTotal,
            BigDecimal costVnd,
            long pendingConversations) {
    }

    public record DiemHoiThoaiNgay(
            LocalDate statDate,
            String channelType,
            UUID assignedUserId,
            String assignedUserName,
            long conversationsStarted,
            long conversationsResolved,
            long botResolved,
            long handoffs,
            long messagesIn,
            long messagesOut,
            Long avgFirstResponseSeconds) {
    }

    public record BacPheu(
            LocalDate statDate,
            String leadSource,
            String channelType,
            long conversationsTotal,
            long conversationsWithSignal,
            long leadsCreated,
            long dealsCreated,
            long dealsWon,
            BigDecimal dealValueTotal,
            boolean scoringEnabled) {
    }

    public record MucLyDo(
            String reason,
            long count,
            BigDecimal lostValueTotal,
            double share) {
    }

    public record ThongKeLyDoRot(
            long dealsLostTotal,
            BigDecimal dealsLostValueTotal,
            long leadsDisqualifiedTotal,
            List<MucLyDo> dealLostReasons,
            List<MucLyDo> leadDisqualifyReasons) {
    }

    public record ExportReportRequest(
            String reportType,
            String format,
            Map<String, Object> params,
            Boolean confirmPersonalData) {
    }
}
