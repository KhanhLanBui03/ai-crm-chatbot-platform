import { apiClient } from '@/src/api/client'
import type { Page } from '@/src/types/api'
import type {
  DanhGiaAi,
  LoaiSuKienAnToan,
  LuotXuLyAi,
  LyDoDanhGia,
  MucNghiemTrong,
  NhanhXuLyAi,
  SuKienAnToan,
} from '@/src/types/schema'

export async function layDanhSachLuotXuLy(params: {
  route?: NhanhXuLyAi
  refused?: boolean
  rating?: 'POSITIVE' | 'NEGATIVE'
  conversationId?: string
  from?: string
  to?: string
  page?: number
  size?: number
}): Promise<Page<LuotXuLyAi>> {
  const res = await apiClient.get<Page<LuotXuLyAi>>('/api/v1/ai-interactions', {
    params,
  })
  return res.data
}

export async function danhGiaLuotXuLy(
  id: string,
  body: {
    rating: 'POSITIVE' | 'NEGATIVE'
    reasonCode?: LyDoDanhGia | null
    comment?: string | null
    correctedAnswer?: string | null
  },
): Promise<DanhGiaAi> {
  const res = await apiClient.post<DanhGiaAi>(
    `/api/v1/ai-interactions/${id}/feedback`,
    body,
  )
  return res.data
}

export async function layDanhSachSuKienAnToan(params: {
  severity?: MucNghiemTrong
  eventType?: LoaiSuKienAnToan
  page?: number
  size?: number
}): Promise<Page<SuKienAnToan>> {
  const res = await apiClient.get<Page<SuKienAnToan>>(
    '/api/v1/safety-events',
    { params },
  )
  return res.data
}
