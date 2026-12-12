package com.thesis.crm.platform.controller;

import com.thesis.crm.common.exception.AppException;
import com.thesis.crm.common.response.ApiResponse;
import com.thesis.crm.platform.dto.AdminStatsDtos.CapNhatGoiRequest;
import com.thesis.crm.platform.dto.AdminStatsDtos.GoiDichVuAdmin;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import com.thesis.crm.platform.dto.AdminStatsDtos.PhanTichNenTang;
import com.thesis.crm.platform.dto.AdminStatsDtos.TaiNguyenAiTenant;
import com.thesis.crm.platform.dto.AdminStatsDtos.ThongKeNenTang;
import com.thesis.crm.platform.service.AdminStatsService;
import com.thesis.crm.security.SecurityUtils;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Cổng Quản trị Nền tảng — phần số liệu tổng hợp.
 *
 * <p>Bổ sung bốn endpoint mà {@code web-dashboard} và {@code mobile-app} đã gọi từ trước nhưng
 * chưa có nơi phục vụ: tổng quan, phân tích, tiêu thụ tài nguyên AI và danh mục gói. Trước đây
 * web bắt lỗi rồi lặng lẽ hiển thị dữ liệu mẫu, khiến số giả trông như số thật.
 *
 * <p>Toàn bộ chỉ đọc. Việc đổi trạng thái doanh nghiệp vẫn nằm ở {@link AdminTenantController}.
 */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminStatsController {

    private final AdminStatsService adminStatsService;

    public AdminStatsController(AdminStatsService adminStatsService) {
        this.adminStatsService = adminStatsService;
    }

    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<ThongKeNenTang>> layTongQuan() {
        kiemTraQuyenPlatformAdmin();
        return ResponseEntity.ok(ApiResponse.ok(adminStatsService.layTongQuan()));
    }

    @GetMapping("/analytics")
    public ResponseEntity<ApiResponse<PhanTichNenTang>> layPhanTich(
            @RequestParam(required = false) Integer soNgay
    ) {
        kiemTraQuyenPlatformAdmin();
        return ResponseEntity.ok(ApiResponse.ok(adminStatsService.layPhanTich(soNgay)));
    }

    @GetMapping("/ai-usage")
    public ResponseEntity<ApiResponse<List<TaiNguyenAiTenant>>> layTaiNguyenAi(
            @RequestParam(defaultValue = "30") int soNgay
    ) {
        kiemTraQuyenPlatformAdmin();
        return ResponseEntity.ok(ApiResponse.ok(adminStatsService.layTaiNguyenAi(soNgay)));
    }

    @GetMapping("/plans")
    public ResponseEntity<ApiResponse<List<GoiDichVuAdmin>>> layDanhSachGoi() {
        kiemTraQuyenPlatformAdmin();
        return ResponseEntity.ok(ApiResponse.ok(adminStatsService.layDanhSachGoi()));
    }

    @PatchMapping("/plans/{code}")
    public ResponseEntity<ApiResponse<GoiDichVuAdmin>> capNhatGoi(
            @PathVariable String code,
            @Valid @RequestBody CapNhatGoiRequest request
    ) {
        kiemTraQuyenPlatformAdmin();
        return ResponseEntity.ok(ApiResponse.ok(adminStatsService.capNhatGoi(code, request)));
    }

    /** Giữ đúng luật quyền của {@link AdminTenantController} để hai nhóm endpoint không lệch nhau. */
    private void kiemTraQuyenPlatformAdmin() {
        if (!"PLATFORM_ADMIN".equalsIgnoreCase(SecurityUtils.getCurrentRole())) {
            throw new AppException("Chỉ quản trị viên nền tảng mới có quyền thực hiện thao tác này.",
                    HttpStatus.FORBIDDEN);
        }
    }
}
