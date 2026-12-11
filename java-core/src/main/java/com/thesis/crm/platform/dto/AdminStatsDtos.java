package com.thesis.crm.platform.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Hợp đồng cho Cổng Quản trị Nền tảng — {@code /api/v1/admin/overview},
 * {@code /analytics}, {@code /ai-usage}, {@code /plans}.
 *
 * <p>Mọi con số ở đây đều tính từ bảng thật. Trường nào chưa có nguồn dữ liệu thì để
 * {@code null} chứ không điền giá trị thay, để giao diện phân biệt được "bằng không"
 * với "chưa đo được".
 */
public final class AdminStatsDtos {

    private AdminStatsDtos() {
    }

    /** Một ô trong biểu đồ phân bố doanh nghiệp theo gói dịch vụ. */
    public record PhanBoGoi(String maGoi, String tenGoi, long soDoanhNghiep) {
    }

    /** Một mốc tháng trong biểu đồ tăng trưởng. */
    public record TangTruongThang(String thang, long soDoanhNghiep, long mrrVnd) {
    }

    /** {@code GET /api/v1/admin/overview}. */
    public record ThongKeNenTang(
            Instant tinhLuc,
            long tongDoanhNghiep,
            long doanhNghiepHoatDong,
            long doanhNghiepDungThu,
            long doanhNghiepBiKhoa,
            long doanhNghiepHetHan,
            long mrrVnd,
            long tongHoiThoaiChuKy,
            long tongTokenAiChuKy,
            List<PhanBoGoi> phanBoTheoGoi,
            List<TangTruongThang> tangTruongThang) {
    }

    /** Một dòng trong bảng tiêu thụ tài nguyên AI theo doanh nghiệp. */
    public record TaiNguyenAiTenant(
            UUID tenantId,
            String tenDoanhNghiep,
            String maGoi,
            long tokenDaDung,
            long tokenHanMuc,
            long chiPhiVnd,
            Long doTreTrungBinhMs,
            long soLuotXuLy) {
    }

    /** Một ngày trong biểu đồ tiêu thụ token toàn nền tảng. */
    public record TokenTheoNgay(LocalDate ngay, long token, long chiPhiVnd) {
    }

    /** Một lát cắt theo nhánh xử lý hoặc theo mô hình ngôn ngữ. */
    public record LatCat(String ten, long soLuot) {
    }

    /** Chỉ số tổng hợp ở đầu trang phân tích nền tảng. */
    public record ChiSoNenTang(
            long tongLuotXuLy,
            long tongToken,
            long tongChiPhiVnd,
            Long doTreTrungBinhMs,
            Double tiLeTuChoi,
            Double tiLePhanHoiTichCuc) {
    }

    /** {@code GET /api/v1/admin/analytics}. */
    public record PhanTichNenTang(
            Instant tinhLuc,
            LocalDate tuNgay,
            LocalDate denNgay,
            ChiSoNenTang chiSo,
            List<TokenTheoNgay> tokenTheoNgay,
            List<LatCat> phanBoNhanh,
            List<LatCat> phanBoMoHinh,
            List<LatCat> phanBoKenh,
            List<TangTruongThang> tangTruongThang,
            List<TaiNguyenAiTenant> topDoanhNghiep) {
    }

    /** {@code GET /api/v1/admin/plans} — gói dịch vụ kèm số doanh nghiệp đang dùng. */
    public record GoiDichVuAdmin(
            String code,
            String name,
            long monthlyPriceVnd,
            int maxUsers,
            int conversationQuota,
            long aiTokenQuota,
            int maxDocuments,
            short maxChannels,
            long soDoanhNghiepDangDung) {
    }

    /** {@code PATCH /api/v1/admin/plans/{code}}. */
    public record CapNhatGoiRequest(
            @jakarta.validation.constraints.NotBlank(message = "Tên gói không được để trống.")
            String name,
            @jakarta.validation.constraints.Min(value = 0, message = "Giá tháng phải >= 0.")
            long monthlyPriceVnd,
            @jakarta.validation.constraints.Min(value = 1, message = "Số người dùng tối đa phải >= 1.")
            int maxUsers,
            @jakarta.validation.constraints.Min(value = 1, message = "Hạn mức hội thoại phải >= 1.")
            int conversationQuota,
            @jakarta.validation.constraints.Min(value = 1000, message = "Hạn mức token AI phải >= 1000.")
            long aiTokenQuota,
            @jakarta.validation.constraints.Min(value = 1, message = "Số tài liệu tối đa phải >= 1.")
            int maxDocuments,
            @jakarta.validation.constraints.Min(value = 1, message = "Số kênh tối đa phải >= 1.")
            short maxChannels) {
    }
}
