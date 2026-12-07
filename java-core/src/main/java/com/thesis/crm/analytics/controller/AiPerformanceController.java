package com.thesis.crm.analytics.controller;

import static com.thesis.crm.security.CurrentActor.isTenantAdmin;
import static com.thesis.crm.security.CurrentActor.requireTenantId;

import com.thesis.crm.analytics.dto.response.AiPerformanceDtos.HieuQuaAi;
import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.BacPheu;
import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.DiemHoiThoaiNgay;
import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.ThongKeLyDoRot;
import com.thesis.crm.analytics.dto.response.OverviewAndFunnelDtos.TongQuan;
import com.thesis.crm.analytics.dto.response.TopicDtos.KyPhanCum;
import com.thesis.crm.analytics.dto.response.TopicDtos.ThongKeChuDe;
import com.thesis.crm.analytics.service.AiPerformanceService;
import com.thesis.crm.analytics.service.OverviewAndFunnelService;
import com.thesis.crm.analytics.service.TopicReportService;
import com.thesis.crm.common.response.ApiResponse;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * UC036 (Tổng quan, Hội thoại theo ngày) · UC037 (Phễu chuyển đổi) · UC038 (Chủ đề hội thoại) ·
 * UC039 (Hiệu quả và chi phí AI). Ngày tính theo múi giờ doanh nghiệp; mặc định 30 ngày qua.
 */
@RestController
@RequestMapping("/api/v1/analytics")
public class AiPerformanceController {

    private final AiPerformanceService service;
    private final TopicReportService topics;
    private final OverviewAndFunnelService overviewAndFunnel;

    public AiPerformanceController(
            AiPerformanceService service,
            TopicReportService topics,
            OverviewAndFunnelService overviewAndFunnel) {
        this.service = service;
        this.topics = topics;
        this.overviewAndFunnel = overviewAndFunnel;
    }

    /** UC036 — SCR006 & SCR048 bảng điều khiển tổng quan. */
    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<TongQuan>> overview(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.ok(overviewAndFunnel.overview(requireTenantId(), from, to)));
    }

    /** UC036 — SCR049 số liệu hội thoại theo ngày. */
    @GetMapping("/conversations")
    public ResponseEntity<ApiResponse<List<DiemHoiThoaiNgay>>> conversations(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String groupBy) {
        return ResponseEntity.ok(ApiResponse.ok(
                overviewAndFunnel.conversations(requireTenantId(), from, to, groupBy)));
    }

    /** UC037 — SCR050 phễu chuyển đổi. */
    @GetMapping("/funnel")
    public ResponseEntity<ApiResponse<List<BacPheu>>> funnel(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String leadSource) {
        return ResponseEntity.ok(ApiResponse.ok(
                overviewAndFunnel.funnel(requireTenantId(), from, to, leadSource)));
    }

    /** UC037 — thống kê lý do thua deal & loại lead theo phễu. */
    @GetMapping("/loss-reasons")
    public ResponseEntity<ApiResponse<ThongKeLyDoRot>> lossReasons(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String leadSource) {
        return ResponseEntity.ok(ApiResponse.ok(
                overviewAndFunnel.lossReasons(requireTenantId(), from, to, leadSource)));
    }

    @GetMapping("/ai-performance")
    public ResponseEntity<ApiResponse<HieuQuaAi>> aiPerformance(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String modelVersion) {
        return ResponseEntity.ok(ApiResponse.ok(service.report(requireTenantId(), isTenantAdmin(), from, to,
                modelVersion)));
    }

    /** UC038 — SCR052 thống kê chủ đề hội thoại. Mặc định lớp {@code INTENT}, 30 ngày gần nhất. */
    @GetMapping("/topics")
    public ResponseEntity<ApiResponse<List<ThongKeChuDe>>> topics(
            @RequestParam(required = false) String dimension,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.ok(topics.report(requireTenantId(), isTenantAdmin(), dimension, from,
                to)));
    }

    /** UC038 — kỳ phân cụm đang dùng cho lớp CLUSTER: nguồn vector, thời điểm, lý do bỏ kỳ. {@code data = null} khi chưa có kỳ nào. */
    @GetMapping("/topics/cluster-run")
    public ResponseEntity<ApiResponse<KyPhanCum>> clusterRun() {
        return ResponseEntity.ok(ApiResponse.ok(topics.kyPhanCum(requireTenantId(), isTenantAdmin())));
    }
}
