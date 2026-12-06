import { apiClient } from '@/src/api/client'
import type { Page } from '@/src/types/api'
import type {
  GhiChu,
  KenhChinh,
  KhachHang,
  KhachHangChiTiet,
  The,
  TrangThaiKhachHang,
} from '@/src/types/schema'

export async function layDanhSachKhachHang(params: {
  q?: string
  status?: TrangThaiKhachHang
  hasConsent?: boolean
  sort?: string
  page?: number
  size?: number
}): Promise<Page<KhachHang>> {
  const res = await apiClient.get<Page<KhachHang>>('/api/v1/contacts', {
    params,
  })
  return res.data
}

export async function taoKhachHang(body: {
  fullName?: string | null
  phone?: string | null
  email?: string | null
  primaryChannel?: KenhChinh
  consentGranted?: boolean
  consentSource?: 'WIDGET' | 'ZALO' | 'FACEBOOK' | 'AGENT_MANUAL'
}): Promise<{ contact: KhachHangChiTiet; duplicateCandidates: KhachHang[] }> {
  const res = await apiClient.post<{
    contact: KhachHangChiTiet
    duplicateCandidates: KhachHang[]
  }>('/api/v1/contacts', body)
  return res.data
}

export async function layChiTietKhachHang(
  id: string,
): Promise<KhachHangChiTiet> {
  const res = await apiClient.get<KhachHangChiTiet>(`/api/v1/contacts/${id}`)
  return res.data
}

export async function hopNhatKhachHang(
  primaryId: string,
  body: { secondaryContactId: string; confirm?: boolean },
): Promise<KhachHangChiTiet> {
  const res = await apiClient.post<KhachHangChiTiet>(
    `/api/v1/contacts/${primaryId}/merge`,
    { confirm: true, ...body },
  )
  return res.data
}

export async function layGhiChuKhachHang(contactId: string): Promise<GhiChu[]> {
  const res = await apiClient.get<GhiChu[]>(
    `/api/v1/contacts/${contactId}/notes`,
  )
  return res.data
}

export async function taoGhiChuKhachHang(
  contactId: string,
  body: { content: string; conversationId?: string | null },
): Promise<GhiChu> {
  const res = await apiClient.post<GhiChu>(
    `/api/v1/contacts/${contactId}/notes`,
    body,
  )
  return res.data
}

export async function capNhatGhiChu(
  contactId: string,
  noteId: string,
  body: { content?: string; isPinned?: boolean },
): Promise<GhiChu> {
  const res = await apiClient.patch<GhiChu>(
    `/api/v1/contacts/${contactId}/notes/${noteId}`,
    body,
  )
  return res.data
}

export async function xoaGhiChu(
  contactId: string,
  noteId: string,
): Promise<void> {
  await apiClient.delete(`/api/v1/contacts/${contactId}/notes/${noteId}`)
}

export async function layDanhSachThe(): Promise<The[]> {
  const res = await apiClient.get<The[]>('/api/v1/tags')
  return res.data
}

export async function taoThe(body: {
  name: string
  color?: string
}): Promise<The> {
  const res = await apiClient.post<The>('/api/v1/tags', body)
  return res.data
}

export async function ganTheKhachHang(
  contactId: string,
  tagId: string,
): Promise<void> {
  await apiClient.put(`/api/v1/contacts/${contactId}/tags/${tagId}`)
}

export async function goTheKhachHang(
  contactId: string,
  tagId: string,
): Promise<void> {
  await apiClient.delete(`/api/v1/contacts/${contactId}/tags/${tagId}`)
}
