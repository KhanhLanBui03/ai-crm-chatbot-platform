/**
 * Kiểu dữ liệu của Cổng Quản trị Nền tảng — khớp từng trường với
 * `java-core/src/main/java/com/thesis/crm/platform/dto/AdminStatsDtos.java`
 * và `TenantAdminDto.java`.
 *
 * Trước đây các kiểu này nằm trong `@/mocks/du-lieu-admin` và tầng API bắt lỗi rồi lặng lẽ
 * trả hằng số mẫu, khiến số giả trông như số thật. Giờ chỉ còn một nguồn: backend.
 *
 * Trường kiểu `number | null` nghĩa là CHƯA ĐO ĐƯỢC, không phải bằng không. Giao diện phải
 * hiện gạch ngang chứ đừng quy về 0.
 */

export type TrangThaiDoanhNghiepAdmin =
  | 'ACTIVE'
  | 'TRIAL'
  | 'SUSPENDED'
  | 'EXPIRED'
  | 'CANCELED'

/** `GET /api/v1/admin/tenants` — một dòng trong danh sách doanh nghiệp. */
export interface DoanhNghiepAdmin {
  id: string
  companyName: string
  slug: string
  contactEmail: string
  phone: string | null
  industry: string | null
  status: TrangThaiDoanhNghiepAdmin
  suspendedReason: string | null
  suspendedAt: string | null
  planCode: string
  planName: string
  userCount: number
  conversationCount: number
  tokenUsed: number
  createdAt: string
}

export interface PhanBoGoi {
  maGoi: string
  tenGoi: string
  soDoanhNghiep: number
}

export interface TangTruongThang {
  thang: string
  soDoanhNghiep: number
  mrrVnd: number
}

/** `GET /api/v1/admin/overview`. */
export interface ThongKeNenTang {
  tinhLuc: string
  tongDoanhNghiep: number
  doanhNghiepHoatDong: number
  doanhNghiepDungThu: number
  doanhNghiepBiKhoa: number
  doanhNghiepHetHan: number
  mrrVnd: number
  tongHoiThoaiChuKy: number
  tongTokenAiChuKy: number
  phanBoTheoGoi: PhanBoGoi[]
  tangTruongThang: TangTruongThang[]
}

/** Một dòng trong bảng tiêu thụ tài nguyên AI theo doanh nghiệp. */
export interface TaiNguyenAiTenant {
  tenantId: string
  tenDoanhNghiep: string
  maGoi: string
  tokenDaDung: number
  tokenHanMuc: number
  chiPhiVnd: number
  /** `null` khi chưa có lượt nào để tính trung bình. */
  doTreTrungBinhMs: number | null
  soLuotXuLy: number
}

export interface TokenTheoNgay {
  ngay: string
  token: number
  chiPhiVnd: number
}

/** Một lát cắt: theo nhánh xử lý, theo mô hình, hoặc theo kênh. */
export interface LatCat {
  ten: string
  soLuot: number
}

export interface ChiSoNenTang {
  tongLuotXuLy: number
  tongToken: number
  tongChiPhiVnd: number
  doTreTrungBinhMs: number | null
  tiLeTuChoi: number | null
  tiLePhanHoiTichCuc: number | null
}

/** `GET /api/v1/admin/analytics`. */
export interface PhanTichNenTang {
  tinhLuc: string
  tuNgay: string
  denNgay: string
  chiSo: ChiSoNenTang
  tokenTheoNgay: TokenTheoNgay[]
  phanBoNhanh: LatCat[]
  phanBoMoHinh: LatCat[]
  phanBoKenh: LatCat[]
  tangTruongThang: TangTruongThang[]
  topDoanhNghiep: TaiNguyenAiTenant[]
}

/** `GET /api/v1/admin/plans` — chỉ đọc, xem ghi chú ở `AdminPlansPage`. */
export interface GoiDichVuAdmin {
  code: string
  name: string
  monthlyPriceVnd: number
  maxUsers: number
  conversationQuota: number
  aiTokenQuota: number
  maxDocuments: number
  maxChannels: number
  soDoanhNghiepDangDung: number
}
