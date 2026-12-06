import { apiClient } from '@/src/api/client'
import type { Page } from '@/src/types/api'
import type {
  BanGhiKiemToan,
  MucNghiemTrongKiemToan,
  MucXoa,
  TrangThaiYeuCauXoa,
  YeuCauXoa,
  YeuCauXoaChiTiet,
} from '@/src/types/schema'

export async function layDanhSachKiemToan(params: {
  q?: string
  action?: string
  severity?: MucNghiemTrongKiemToan
  entityType?: string
  from?: string
  to?: string
  sort?: 'occurredAt' | '-occurredAt'
  page?: number
  size?: number
}): Promise<Page<BanGhiKiemToan>> {
  const res = await apiClient.get<Page<BanGhiKiemToan>>('/api/v1/audit-logs', {
    params,
  })
  return res.data
}

export async function xemDayDuBanGhi(
  id: number,
  reason: string,
): Promise<BanGhiKiemToan> {
  const res = await apiClient.post<BanGhiKiemToan>(
    `/api/v1/audit-logs/${id}/reveal`,
    { reason },
  )
  return res.data
}

export async function layDanhSachYeuCauXoa(params: {
  status?: TrangThaiYeuCauXoa
  page?: number
  size?: number
}): Promise<Page<YeuCauXoa>> {
  const res = await apiClient.get<Page<YeuCauXoa>>('/api/v1/erasure-requests', {
    params,
  })
  return res.data
}

export async function xemTruocPhamViXoa(contactId: string): Promise<MucXoa[]> {
  const res = await apiClient.get<MucXoa[]>('/api/v1/erasure-requests/preview', {
    params: { contactId },
  })
  return res.data
}

export async function layChiTietYeuCauXoa(
  id: string,
): Promise<YeuCauXoaChiTiet> {
  const res = await apiClient.get<YeuCauXoaChiTiet>(
    `/api/v1/erasure-requests/${id}`,
  )
  return res.data
}

export async function taoYeuCauXoa(body: {
  contactId: string
  legalBasis: string
  requestedBy: 'CONTACT' | 'STAFF'
}): Promise<YeuCauXoaChiTiet> {
  const res = await apiClient.post<YeuCauXoaChiTiet>(
    '/api/v1/erasure-requests',
    body,
  )
  return res.data
}

export async function xacMinhDanhTinhXoa(
  id: string,
): Promise<YeuCauXoaChiTiet> {
  const res = await apiClient.post<YeuCauXoaChiTiet>(
    `/api/v1/erasure-requests/${id}/verify-identity`,
  )
  return res.data
}

export async function thucThiYeuCauXoa(id: string): Promise<YeuCauXoaChiTiet> {
  const res = await apiClient.post<YeuCauXoaChiTiet>(
    `/api/v1/erasure-requests/${id}/execute`,
  )
  return res.data
}
