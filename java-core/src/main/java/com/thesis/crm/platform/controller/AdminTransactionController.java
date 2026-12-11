package com.thesis.crm.platform.controller;

import com.thesis.crm.common.exception.AppException;
import com.thesis.crm.common.response.ApiResponse;
import com.thesis.crm.platform.dto.AdminTransactionDtos.AdminTransactionItem;
import com.thesis.crm.platform.dto.AdminTransactionDtos.AdminTransactionSummary;
import com.thesis.crm.platform.dto.AdminTransactionDtos.ConfirmTransactionRequest;
import com.thesis.crm.platform.service.AdminTransactionService;
import com.thesis.crm.security.SecurityUtils;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/transactions")
public class AdminTransactionController {

    private final AdminTransactionService adminTransactionService;

    public AdminTransactionController(AdminTransactionService adminTransactionService) {
        this.adminTransactionService = adminTransactionService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<AdminTransactionSummary>> danhSach(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size
    ) {
        kiemTraQuyenPlatformAdmin();
        return ResponseEntity.ok(ApiResponse.ok(adminTransactionService.danhSach(q, status, page, size)));
    }

    @PostMapping("/{id}/confirm")
    public ResponseEntity<ApiResponse<AdminTransactionItem>> xacNhan(
            @PathVariable UUID id,
            @RequestBody(required = false) ConfirmTransactionRequest request
    ) {
        kiemTraQuyenPlatformAdmin();
        String note = request != null ? request.note() : null;
        return ResponseEntity.ok(ApiResponse.ok(adminTransactionService.xacNhanThuCong(id, note)));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<ApiResponse<AdminTransactionItem>> huy(@PathVariable UUID id) {
        kiemTraQuyenPlatformAdmin();
        return ResponseEntity.ok(ApiResponse.ok(adminTransactionService.huyGiaoDich(id)));
    }

    private void kiemTraQuyenPlatformAdmin() {
        if (!"PLATFORM_ADMIN".equalsIgnoreCase(SecurityUtils.getCurrentRole())) {
            throw new AppException("Chỉ quản trị viên nền tảng mới có quyền thực hiện thao tác này.",
                    HttpStatus.FORBIDDEN);
        }
    }
}
