package com.thesis.crm.security;

import com.thesis.crm.common.exception.AppException;
import java.util.UUID;
import org.springframework.http.HttpStatus;

/**
 * Lấy danh tính người gọi từ JWT ĐÃ XÁC THỰC — không bao giờ từ query/body/path (CLAUDE.md luật 1).
 * Thiếu thì 401 ngay, không đoán và không mặc định.
 */
public final class CurrentActor {

    private CurrentActor() {}

    public static UUID requireTenantId() {
        UUID tenantId = SecurityUtils.getCurrentTenantId();
        if (tenantId == null) {
            // Phan biet hai ca de tra dung ma HTTP:
            //  - Co userId ma thieu tenant => da xac thuc nhung khong thuoc doanh nghiep nao
            //    (dien hinh la quan tri nen tang goi endpoint cua tenant). Dung quyen han: 403.
            //  - Khong co userId => khong co phien hop le: 401.
            // Trang web/mobile da chan dieu huong nen ca nay hiem khi cham toi, nhung tra 401 cho
            // mot nguoi DA dang nhap la sai ngu nghia va danh lac huong luc go loi.
            if (SecurityUtils.getCurrentUserId() != null) {
                throw new AppException(
                        "Tài khoản này không thuộc doanh nghiệp nào nên không dùng được chức năng của doanh nghiệp.",
                        HttpStatus.FORBIDDEN);
            }
            throw new AppException(
                    "Phiên làm việc không hợp lệ hoặc thiếu thông tin doanh nghiệp.", HttpStatus.UNAUTHORIZED);
        }
        return tenantId;
    }

    /** Người thao tác — cần cho nhật ký kiểm toán và quyền sửa/xoá. */
    public static UUID requireUserId() {
        UUID userId = SecurityUtils.getCurrentUserId();
        if (userId == null) {
            throw new AppException("Phiên làm việc không xác định được người dùng.", HttpStatus.UNAUTHORIZED);
        }
        return userId;
    }

    public static boolean isTenantAdmin() {
        return SecurityUtils.isTenantAdmin();
    }
}
