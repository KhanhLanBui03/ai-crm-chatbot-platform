import { apiClient } from '@/src/api/client'
import type { Page } from '@/src/types/api'
import type {
  DanhGiaAi,
  HoiThoaiChiTiet,
  HoiThoaiTomTat,
  LyDoChuyenGiao,
  LyDoDanhGia,
  NguCanhHoiThoai,
  NguoiNhanHoiThoai,
  SuKienChuyenGiao,
  TinNhan,
  TinhTrangHangCho,
  TomTatHoiThoai,
  TrangThaiHoiThoai,
} from '@/src/types/schema'

export async function layDanhSachHoiThoai(params: {
  scope?: 'all' | 'mine' | 'unassigned'
  status?: TrangThaiHoiThoai
  q?: string
  page?: number
  size?: number
}): Promise<Page<HoiThoaiTomTat>> {
  const res = await apiClient.get<Page<HoiThoaiTomTat>>(
    '/api/v1/conversations',
    { params },
  )
  return res.data
}

export async function laySoHoiThoaiCho(): Promise<{ waiting: number }> {
  const res = await apiClient.get<{ waiting: number }>(
    '/api/v1/conversations/waiting-count',
  )
  return res.data
}

export async function layTinhTrangHangCho(): Promise<TinhTrangHangCho> {
  const res = await apiClient.get<TinhTrangHangCho>(
    '/api/v1/conversations/queue-status',
  )
  return res.data
}

export async function layNguoiNhanHoiThoai(): Promise<NguoiNhanHoiThoai[]> {
  const res = await apiClient.get<NguoiNhanHoiThoai[]>(
    '/api/v1/conversations/assignees',
  )
  return res.data
}

export async function layChiTietHoiThoai(
  id: string,
): Promise<HoiThoaiChiTiet> {
  const res = await apiClient.get<HoiThoaiChiTiet>(
    `/api/v1/conversations/${id}`,
  )
  return res.data
}

export async function danhDauDaDoc(id: string): Promise<void> {
  await apiClient.post(`/api/v1/conversations/${id}/read`)
}

export async function guiTinNhan(
  id: string,
  body: { content: string; contentType?: 'TEXT' },
): Promise<TinNhan> {
  const res = await apiClient.post<TinNhan>(
    `/api/v1/conversations/${id}/messages`,
    {
      contentType: 'TEXT',
      ...body,
    },
  )
  return res.data
}

export async function ganHoiThoai(
  id: string,
  body: { assigneeUserId?: string | null; reason?: string | null },
): Promise<HoiThoaiTomTat> {
  const res = await apiClient.post<HoiThoaiTomTat>(
    `/api/v1/conversations/${id}/assign`,
    body,
  )
  return res.data
}

export async function traVeHangCho(
  id: string,
  body: { reason: string },
): Promise<HoiThoaiTomTat> {
  const res = await apiClient.post<HoiThoaiTomTat>(
    `/api/v1/conversations/${id}/release`,
    body,
  )
  return res.data
}

export async function chuyenGiaoHoiThoai(
  id: string,
  body: { direction: 'BOT_TO_AGENT' | 'AGENT_TO_BOT'; reason: LyDoChuyenGiao },
): Promise<SuKienChuyenGiao> {
  const res = await apiClient.post<SuKienChuyenGiao>(
    `/api/v1/conversations/${id}/handoff`,
    body,
  )
  return res.data
}

export async function doiTrangThaiHoiThoai(
  id: string,
  body: { status: TrangThaiHoiThoai; closedReason?: string | null },
): Promise<HoiThoaiTomTat> {
  const res = await apiClient.post<HoiThoaiTomTat>(
    `/api/v1/conversations/${id}/status`,
    body,
  )
  return res.data
}

export async function layNguCanhHoiThoai(
  id: string,
): Promise<NguCanhHoiThoai> {
  const res = await apiClient.get<NguCanhHoiThoai>(
    `/api/v1/conversations/${id}/context`,
  )
  return res.data
}

export async function taoTomTatHoiThoai(
  id: string,
): Promise<TomTatHoiThoai> {
  const res = await apiClient.post<TomTatHoiThoai>(
    `/api/v1/conversations/${id}/summary`,
  )
  return res.data
}

export async function danhGiaLuotAi(
  aiInteractionId: string,
  body: {
    rating: 'POSITIVE' | 'NEGATIVE'
    reasonCode?: LyDoDanhGia
    comment?: string
    correctedAnswer?: string
  },
): Promise<DanhGiaAi> {
  const res = await apiClient.post<DanhGiaAi>(
    `/api/v1/ai-interactions/${aiInteractionId}/feedback`,
    body,
  )
  return res.data
}
