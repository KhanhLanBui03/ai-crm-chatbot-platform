import { apiClient } from '@/src/api/client'
import type { Page } from '@/src/types/api'
import type {
  CongViecNap,
  DoanTaiLieu,
  KhoangTrongTriThuc,
  LoaiKhoangTrong,
  LoaiNguonTaiLieu,
  TaiLieu,
  TaiLieuChiTiet,
  TrangThaiCongViecNap,
  TrangThaiTaiLieu,
} from '@/src/types/schema'

export async function layDanhSachTaiLieu(params: {
  q?: string
  status?: TrangThaiTaiLieu
  sourceType?: LoaiNguonTaiLieu
  page?: number
  size?: number
}): Promise<Page<TaiLieu>> {
  const res = await apiClient.get<Page<TaiLieu>>('/api/v1/documents', {
    params,
  })
  return res.data
}

export async function layChiTietTaiLieu(id: string): Promise<TaiLieuChiTiet> {
  const res = await apiClient.get<TaiLieuChiTiet>(`/api/v1/documents/${id}`)
  return res.data
}

export async function layDanhSachDoanTaiLieu(
  id: string,
  params: { page?: number; size?: number },
): Promise<Page<DoanTaiLieu>> {
  const res = await apiClient.get<Page<DoanTaiLieu>>(
    `/api/v1/documents/${id}/chunks`,
    { params },
  )
  return res.data
}

export async function taiLenTaiLieu(params: {
  uri: string
  name: string
  mimeType: string
  title: string
  description?: string | null
  language?: string
}): Promise<TaiLieu> {
  const formData = new FormData()
  formData.append('file', {
    uri: params.uri,
    name: params.name,
    type: params.mimeType || 'application/octet-stream',
  } as unknown as Blob)
  formData.append('title', params.title)
  if (params.description) formData.append('description', params.description)
  formData.append('language', params.language ?? 'vi')

  const res = await apiClient.post<TaiLieu>('/api/v1/documents', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60_000,
  })
  return res.data
}

export async function suaTaiLieu(
  id: string,
  body: { title: string; description?: string | null },
): Promise<TaiLieuChiTiet> {
  const res = await apiClient.patch<TaiLieuChiTiet>(
    `/api/v1/documents/${id}`,
    body,
  )
  return res.data
}

export async function napLaiTaiLieu(id: string): Promise<CongViecNap> {
  const res = await apiClient.post<CongViecNap>(
    `/api/v1/documents/${id}/reindex`,
  )
  return res.data
}

export async function luuTruTaiLieu(id: string): Promise<void> {
  await apiClient.delete(`/api/v1/documents/${id}`)
}

export async function layDanhSachCongViecNap(params: {
  state?: TrangThaiCongViecNap
  page?: number
  size?: number
}): Promise<Page<CongViecNap>> {
  const res = await apiClient.get<Page<CongViecNap>>('/api/v1/ingestion-jobs', {
    params,
  })
  return res.data
}

export async function layDanhSachKhoangTrong(params: {
  gapType?: LoaiKhoangTrong
  page?: number
  size?: number
}): Promise<Page<KhoangTrongTriThuc>> {
  const res = await apiClient.get<Page<KhoangTrongTriThuc>>(
    '/api/v1/knowledge-gaps',
    { params },
  )
  return res.data
}
