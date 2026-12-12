import { apiClient } from '@/src/api/client'
import type { Page } from '@/src/types/api'
import type { TenantAdmin } from '@/src/types/schema'

export async function layDanhSachDoanhNghiepAdmin(params: {
  q?: string
  status?: string
  planCode?: string
  page?: number
  size?: number
}): Promise<Page<TenantAdmin>> {
  const res = await apiClient.get<Page<TenantAdmin>>('/api/v1/admin/tenants', {
    params,
  })
  return res.data
}

export async function dinhChiDoanhNghiep(
  id: string,
  reason: string,
): Promise<TenantAdmin> {
  const res = await apiClient.post<TenantAdmin>(
    `/api/v1/admin/tenants/${id}/suspend`,
    { reason },
  )
  return res.data
}

export async function kichHoatDoanhNghiep(id: string): Promise<TenantAdmin> {
  const res = await apiClient.post<TenantAdmin>(
    `/api/v1/admin/tenants/${id}/activate`,
  )
  return res.data
}

// ─── Số liệu toàn nền tảng (AdminStatsController) ────────────────────────────
// Bốn endpoint chỉ đọc, gộp số của mọi doanh nghiệp. Trường nào backend chưa đo được
// thì trả null — giao diện phải hiện "chưa đo", tuyệt đối không thay bằng 0.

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

export interface TaiNguyenAiTenant {
  tenantId: string
  tenDoanhNghiep: string
  maGoi: string
  tokenDaDung: number
  tokenHanMuc: number
  chiPhiVnd: number
  doTreTrungBinhMs: number | null
  soLuotXuLy: number
}

export interface TokenTheoNgay {
  ngay: string
  token: number
  chiPhiVnd: number
}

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

export async function layTongQuanNenTang(): Promise<ThongKeNenTang> {
  const res = await apiClient.get<ThongKeNenTang>('/api/v1/admin/overview')
  return res.data
}

export async function layPhanTichNenTang(soNgay = 30): Promise<PhanTichNenTang> {
  const res = await apiClient.get<PhanTichNenTang>('/api/v1/admin/analytics', {
    params: { soNgay },
  })
  return res.data
}

export async function layTaiNguyenAiNenTang(soNgay = 30): Promise<TaiNguyenAiTenant[]> {
  const res = await apiClient.get<TaiNguyenAiTenant[]>('/api/v1/admin/ai-usage', {
    params: { soNgay },
  })
  return res.data
}

export async function layDanhSachGoiAdmin(): Promise<GoiDichVuAdmin[]> {
  const res = await apiClient.get<GoiDichVuAdmin[]>('/api/v1/admin/plans')
  return res.data
}
