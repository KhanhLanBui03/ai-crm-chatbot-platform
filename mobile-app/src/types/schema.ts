import type { components } from '@/src/types/api-schema'

export type Schemas = components['schemas']

// ── Enum ──────────────────────────────────────────────────────────────────────

export type MaVaiTro = Schemas['MaVaiTro']
export type TrangThaiNguoiDung = Schemas['TrangThaiNguoiDung']
export type MaGoi = Schemas['MaGoi']
export type GiongDieuAi = Schemas['GiongDieuAi']
export type CheDoPhanCong = Schemas['CheDoPhanCong']
export type TrangThaiDoanhNghiep = Schemas['TrangThaiDoanhNghiep']
export type TrangThaiThueBao = Schemas['TrangThaiThueBao']
export type LoaiKenh = Schemas['LoaiKenh']
export type KenhChinh = Schemas['KenhChinh']
export type TrangThaiKenh = Schemas['TrangThaiKenh']
export type TrangThaiHoiThoai = Schemas['TrangThaiHoiThoai']
export type LoaiNguoiGui = Schemas['LoaiNguoiGui']
export type LoaiNoiDung = Schemas['LoaiNoiDung']
export type TrangThaiGui = Schemas['TrangThaiGui']
export type LyDoChuyenGiao = Schemas['LyDoChuyenGiao']
export type TrangThaiKhachHang = Schemas['TrangThaiKhachHang']
export type NhanhXuLyAi = Schemas['NhanhXuLyAi']
export type LyDoTuChoi = Schemas['LyDoTuChoi']
export type LyDoDanhGia = Schemas['LyDoDanhGia']
export type TrangThaiLead = Schemas['TrangThaiLead']
export type NguonLead = Schemas['NguonLead']
export type MucDo = Schemas['MucDo']
export type TrangThaiDeal = Schemas['TrangThaiDeal']
export type LoaiHoatDong = Schemas['LoaiHoatDong']
export type KetQuaHoatDong = Schemas['KetQuaHoatDong']
export type TrangThaiNhacViec = Schemas['TrangThaiNhacViec']
export type LoaiNguonTaiLieu = Schemas['LoaiNguonTaiLieu']
export type TrangThaiTaiLieu = Schemas['TrangThaiTaiLieu']
export type TrangThaiCongViecNap = Schemas['TrangThaiCongViecNap']
export type LoaiKhoangTrong = Schemas['LoaiKhoangTrong']
export type MucNghiemTrong = Schemas['MucNghiemTrong']
export type LoaiSuKienAnToan = Schemas['LoaiSuKienAnToan']
export type LoaiBaoCao = Schemas['LoaiBaoCao']
export type MucNghiemTrongKiemToan = Schemas['MucNghiemTrongKiemToan']
export type LoaiChuThe = Schemas['LoaiChuThe']
export type TrangThaiYeuCauXoa = Schemas['TrangThaiYeuCauXoa']
export type ThaoTacXoa = Schemas['ThaoTacXoa']

// ── Xác thực, người dùng, doanh nghiệp ────────────────────────────────────────

export type DangKyResult = Schemas['DangKyResult']
export type NguoiDungHienTai = Schemas['NguoiDungHienTai']
export type KetQuaDangNhap = Schemas['KetQuaDangNhap'] & {
  refreshToken?: string | null
}
export type NguoiDung = Schemas['NguoiDung']
export type VaiTro = Schemas['VaiTro']
export type DoanhNghiep = Schemas['DoanhNghiep'] & {
  contactEmail?: string
  phone?: string | null
}
export type GoiDichVu = Schemas['GoiDichVu']
export type ThueBao = Schemas['ThueBao']
export type HanMucSuDung = Schemas['HanMucSuDung']
export type MotHanMuc = Schemas['MotHanMuc']
export type DiemSuDungNgay = Schemas['DiemSuDungNgay']
export type CauHinhWidget = Schemas['CauHinhWidget']

export interface TenantAdmin {
  id: string
  companyName: string
  slug: string
  contactEmail: string | null
  phone: string | null
  industry: string | null
  status: string
  suspendedReason: string | null
  suspendedAt: string | null
  planCode: string | null
  planName: string | null
  userCount: number
  conversationCount: number
  tokenUsed: number
  createdAt: string
}

// ── Hộp thư & Kho tri thức & AI ───────────────────────────────────────────────

export type HoiThoaiTomTat = Schemas['HoiThoaiTomTat']
export type HoiThoaiChiTiet = Schemas['HoiThoaiChiTiet']
export type NguCanhHoiThoai = Schemas['NguCanhHoiThoai']
export type TomTatHoiThoai = Schemas['TomTatHoiThoai']
export type TinNhan = Schemas['TinNhan']
export type TrichDan = Schemas['TrichDan']
export type SuKienChuyenGiao = Schemas['SuKienChuyenGiao']
export type LuotXuLyAi = Schemas['LuotXuLyAi']
export type DanhGiaAi = Schemas['DanhGiaAi']
export type SuKienAnToan = Schemas['SuKienAnToan']
export type NguoiNhanHoiThoai = Schemas['NguoiNhanHoiThoai']
export type TinhTrangHangCho = Schemas['TinhTrangHangCho']
export type TaiLieu = Schemas['TaiLieu']
export type TaiLieuChiTiet = Schemas['TaiLieuChiTiet']
export type CongViecNap = Schemas['CongViecNap']
export type DoanTaiLieu = Schemas['DoanTaiLieu']
export type KhoangTrongTriThuc = Schemas['KhoangTrongTriThuc']

// ── Khách hàng ────────────────────────────────────────────────────────────────

export type KhachHang = Schemas['KhachHang']
export type KhachHangChiTiet = Schemas['KhachHangChiTiet']
export type DanhTinhKenh = Schemas['DanhTinhKenh']
export type GhiChu = Schemas['GhiChu']
export type The = Schemas['The']

// ── Bán hàng, Phân tích, Kiểm toán ────────────────────────────────────────────

export type Lead = Schemas['Lead']
export type LeadChiTiet = Schemas['LeadChiTiet']
export type DiemLead = Schemas['DiemLead']
export type LyDoLoaiLead = Schemas['LyDoLoaiLead']
export type LyDoThuaDeal = Schemas['LyDoThuaDeal']
export type ChuyenDoiLeadResult = Schemas['ChuyenDoiLeadResult']
export type Pheu = Schemas['Pheu']
export type GiaiDoanPheu = Schemas['GiaiDoanPheu']
export type Deal = Schemas['Deal']
export type DealChiTiet = Schemas['DealChiTiet']
export type HoatDong = Schemas['HoatDong']
export type TongQuan = Schemas['TongQuan']
export type DiemHoiThoaiNgay = Schemas['DiemHoiThoaiNgay']
export type BacPheu = Schemas['BacPheu']
export type ThongKeChuDe = Schemas['ThongKeChuDe']
export type KyPhanCum = Schemas['KyPhanCum']
export type HieuQuaAi = Schemas['HieuQuaAi']
export type BanGhiKiemToan = Schemas['BanGhiKiemToan']
export type YeuCauXoa = Schemas['YeuCauXoa']
export type YeuCauXoaChiTiet = Schemas['YeuCauXoaChiTiet']
export type MucXoa = Schemas['MucXoa']
