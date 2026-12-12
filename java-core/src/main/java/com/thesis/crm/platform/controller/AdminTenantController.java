package com.thesis.crm.platform.controller;

import com.thesis.crm.common.exception.AppException;
import com.thesis.crm.common.response.ApiResponse;
import com.thesis.crm.common.response.PageResponse;
import com.thesis.crm.platform.dto.AdminTransactionDtos.AdminChangePlanRequest;
import com.thesis.crm.platform.dto.AdminTransactionDtos.ExtendTrialRequest;
import com.thesis.crm.platform.dto.SuspendTenantRequest;
import com.thesis.crm.platform.dto.TenantAdminDto;
import com.thesis.crm.platform.dto.TenantDetailAdminDto;
import com.thesis.crm.platform.service.AdminTenantService;
import com.thesis.crm.security.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/tenants")
public class AdminTenantController {

    private final AdminTenantService adminTenantService;

    public AdminTenantController(AdminTenantService adminTenantService) {
        this.adminTenantService = adminTenantService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<TenantAdminDto>>> layDanhSachDoanhNghiep(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String planCode,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size
    ) {
        kiemTraQuyenPlatformAdmin();
        PageResponse<TenantAdminDto> result = adminTenantService.layDanhSachDoanhNghiep(q, status, planCode, page, size);
        return ResponseEntity.ok(ApiResponse.ok(result));
    }

    @PostMapping("/{id}/suspend")
    public ResponseEntity<ApiResponse<TenantAdminDto>> dinhChiDoanhNghiep(
            @PathVariable UUID id,
            @Valid @RequestBody SuspendTenantRequest request
    ) {
        kiemTraQuyenPlatformAdmin();
        TenantAdminDto result = adminTenantService.dinhChiDoanhNghiep(id, request.reason());
        return ResponseEntity.ok(ApiResponse.ok(result));
    }

    @PostMapping("/{id}/activate")
    public ResponseEntity<ApiResponse<TenantAdminDto>> kichHoatDoanhNghiep(@PathVariable UUID id) {
        kiemTraQuyenPlatformAdmin();
        TenantAdminDto result = adminTenantService.kichHoatDoanhNghiep(id);
        return ResponseEntity.ok(ApiResponse.ok(result));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<TenantDetailAdminDto>> layChiTietDoanhNghiep(@PathVariable UUID id) {
        kiemTraQuyenPlatformAdmin();
        return ResponseEntity.ok(ApiResponse.ok(adminTenantService.layChiTietDoanhNghiep(id)));
    }

    @PostMapping("/{id}/extend-trial")
    public ResponseEntity<ApiResponse<TenantDetailAdminDto>> giaHanDungThu(
            @PathVariable UUID id,
            @Valid @RequestBody ExtendTrialRequest request
    ) {
        kiemTraQuyenPlatformAdmin();
        return ResponseEntity.ok(ApiResponse.ok(adminTenantService.giaHanDungThu(id, request.days())));
    }

    @PostMapping("/{id}/change-plan")
    public ResponseEntity<ApiResponse<TenantDetailAdminDto>> doiGoiDoanhNghiep(
            @PathVariable UUID id,
            @Valid @RequestBody AdminChangePlanRequest request
    ) {
        kiemTraQuyenPlatformAdmin();
        return ResponseEntity.ok(ApiResponse.ok(
                adminTenantService.doiGoiDoanhNghiep(id, request.planCode(), request.months())));
    }

    /**
     * Lớp chặn thứ hai sau luật {@code /api/v1/admin/**} ở {@code SecurityConfig}. Giữ cả hai vì
     * phân quyền ở chuỗi filter bảo vệ theo ĐƯỜNG DẪN, còn hàm này bảo vệ theo LỚP — ai gọi service
     * từ chỗ khác (job nền, test) vẫn bị kiểm.
     *
     * <p>Trước 05/12/2026 hàm này chấp nhận cả {@code TENANT_ADMIN} kèm comment "dev test". Đã đo:
     * quản trị viên của một doanh nghiệp đọc được tên 14 doanh nghiệp khác, MRR và tổng token AI
     * toàn nền tảng, và {@code POST /{id}/suspend} trả 404 chứ không 403 — tức quyền ghi cũng lọt.
     */
    private void kiemTraQuyenPlatformAdmin() {
        if (!"PLATFORM_ADMIN".equalsIgnoreCase(SecurityUtils.getCurrentRole())) {
            throw new AppException("Chỉ quản trị viên nền tảng mới có quyền thực hiện thao tác này.",
                    HttpStatus.FORBIDDEN);
        }
    }
}
