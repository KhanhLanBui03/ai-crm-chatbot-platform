import { apiClient } from '@/src/api/client'
import type { Page } from '@/src/types/api'
import type {
  CheDoPhanCong,
  DiemSuDungNgay,
  DoanhNghiep,
  GiongDieuAi,
  GoiDichVu,
  HanMucSuDung,
  MaGoi,
  MaVaiTro,
  NguoiDung,
  ThueBao,
  TrangThaiNguoiDung,
  VaiTro,
} from '@/src/types/schema'

export interface DonThanhToan {
  id: string
  orderCode: string
  planCode: MaGoi
  planName: string
  amountVnd: number
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELED'
  bankCode: string
  accountNumber: string
  accountName: string
  transferContent: string
  qrUrl: string
  expiresAt: string
  paidAt: string | null
  createdAt: string
  devSimulateEnabled: boolean
}

export async function layDoanhNghiep(): Promise<DoanhNghiep> {
  const res = await apiClient.get<DoanhNghiep>('/api/v1/tenant')
  return res.data
}

export async function capNhatDoanhNghiep(body: {
  name?: string
  industry?: string | null
  timezone?: string
  aiTone?: GiongDieuAi
  leadScoreThreshold?: number
  autoLeadCreation?: boolean
  assignmentMode?: CheDoPhanCong
}): Promise<DoanhNghiep> {
  const res = await apiClient.patch<DoanhNghiep>('/api/v1/tenant', body)
  return res.data
}

export async function layThueBao(): Promise<ThueBao> {
  const res = await apiClient.get<ThueBao>('/api/v1/subscription')
  return res.data
}

export async function layDanhSachGoi(): Promise<GoiDichVu[]> {
  const res = await apiClient.get<GoiDichVu[]>('/api/v1/plans')
  return res.data
}

export async function doiGoiDichVu(planCode: MaGoi): Promise<ThueBao> {
  const res = await apiClient.post<ThueBao>('/api/v1/subscription/change', {
    planCode,
  })
  return res.data
}

export async function taoDonThanhToan(planCode: MaGoi): Promise<DonThanhToan> {
  const res = await apiClient.post<DonThanhToan>('/api/v1/payments/orders', {
    planCode,
  })
  return res.data
}

export async function layChiTietThanhToan(id: string): Promise<DonThanhToan> {
  const res = await apiClient.get<DonThanhToan>(`/api/v1/payments/orders/${id}`)
  return res.data
}

export async function layLichSuThanhToan(): Promise<DonThanhToan[]> {
  const res = await apiClient.get<DonThanhToan[]>('/api/v1/payments/orders')
  return res.data
}

export async function huyDonThanhToan(id: string): Promise<DonThanhToan> {
  const res = await apiClient.post<DonThanhToan>(`/api/v1/payments/orders/${id}/cancel`)
  return res.data
}

export async function giaLapThanhToan(id: string): Promise<DonThanhToan> {
  const res = await apiClient.post<DonThanhToan>(`/api/v1/payments/orders/${id}/simulate-paid`)
  return res.data
}

export async function layHanMucSuDung(): Promise<HanMucSuDung> {
  const res = await apiClient.get<HanMucSuDung>('/api/v1/usage')
  return res.data
}

export async function layMucSuDungTheoNgay(params: {
  from?: string
  to?: string
  groupBy?: 'channel' | 'route'
  page?: number
  size?: number
}): Promise<Page<DiemSuDungNgay>> {
  const res = await apiClient.get<Page<DiemSuDungNgay>>('/api/v1/usage/daily', {
    params,
  })
  return res.data
}

export async function layDanhSachNguoiDung(params: {
  q?: string
  status?: TrangThaiNguoiDung
  roleCode?: MaVaiTro
  page?: number
  size?: number
}): Promise<Page<NguoiDung>> {
  const res = await apiClient.get<Page<NguoiDung>>('/api/v1/users', { params })
  return res.data
}

export async function moiNguoiDung(body: {
  email: string
  fullName?: string | null
  roleCode: MaVaiTro
}): Promise<NguoiDung> {
  const res = await apiClient.post<NguoiDung>('/api/v1/users', body)
  return res.data
}

export async function capNhatNguoiDung(
  id: string,
  body: { fullName?: string; roleCode?: MaVaiTro; status?: TrangThaiNguoiDung },
): Promise<NguoiDung> {
  const res = await apiClient.patch<NguoiDung>(`/api/v1/users/${id}`, body)
  return res.data
}

export async function voHieuHoaNguoiDung(id: string): Promise<NguoiDung> {
  const res = await apiClient.post<NguoiDung>(`/api/v1/users/${id}/disable`)
  return res.data
}

export async function kichHoatNguoiDung(id: string): Promise<NguoiDung> {
  const res = await apiClient.post<NguoiDung>(`/api/v1/users/${id}/enable`)
  return res.data
}

export async function guiLaiLoiMoi(id: string): Promise<void> {
  await apiClient.post(`/api/v1/users/${id}/resend-invitation`)
}

export async function xoaNguoiDung(id: string): Promise<void> {
  await apiClient.delete(`/api/v1/users/${id}`)
}

export async function layDanhSachVaiTro(): Promise<VaiTro[]> {
  const res = await apiClient.get<VaiTro[]>('/api/v1/roles')
  return res.data
}
