package com.thesis.crm.analytics.controller;

import static com.thesis.crm.security.CurrentActor.requireTenantId;
import static com.thesis.crm.security.CurrentActor.requireUserId;

import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.ExportReportRequest;
import com.thesis.crm.analytics.service.OverviewAndFunnelService;
import java.util.Locale;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** UC042 nhánh 4.2 — xuất báo cáo đồng bộ ra tệp CSV và ghi nhật ký kiểm toán. */
@RestController
@RequestMapping("/api/v1/reports")
public class ReportExportController {

    private static final MediaType CSV_UTF8 = MediaType.parseMediaType("text/csv; charset=UTF-8");

    private final OverviewAndFunnelService service;

    public ReportExportController(OverviewAndFunnelService service) {
        this.service = service;
    }

    @PostMapping("/exports")
    public ResponseEntity<byte[]> exportReport(@RequestBody ExportReportRequest body) {
        byte[] content = service.exportReport(requireTenantId(), requireUserId(), body);
        String prefix = body != null && body.reportType() != null && !body.reportType().isBlank()
                ? body.reportType().strip().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9_-]", "-")
                : "bao-cao";
        return ResponseEntity.ok()
                .contentType(CSV_UTF8)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + prefix + ".csv\"")
                .body(content);
    }
}
