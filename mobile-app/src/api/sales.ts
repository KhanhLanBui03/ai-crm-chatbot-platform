import { apiClient } from '@/src/api/client'
import type { Page } from '@/src/types/api'
import type {
  ChuyenDoiLeadResult,
  Deal,
  DealChiTiet,
  DiemLead,
  HoatDong,
  KetQuaHoatDong,
  Lead,
  LeadChiTiet,
  LoaiHoatDong,
  LyDoLoaiLead,
  LyDoThuaDeal,
  MucDo,
  NguonLead,
  Pheu,
  TrangThaiDeal,
  TrangThaiLead,
  TrangThaiNhacViec,
} from '@/src/types/schema'

export async function layDanhSachLead(params: {
  q?: string
  status?: TrangThaiLead
  source?: NguonLead
  ownerUserId?: string
  minScore?: number
  contactId?: string
  page?: number
  size?: number
}): Promise<Page<Lead>> {
  const res = await apiClient.get<Page<Lead>>('/api/v1/leads', { params })
  return res.data
}

export async function layChiTietLead(id: string): Promise<LeadChiTiet> {
  const res = await apiClient.get<LeadChiTiet>(`/api/v1/leads/${id}`)
  return res.data
}

export async function taoLead(body: {
  contactId: string
  sourceConversationId?: string | null
  interestedProduct?: string | null
  budgetMin?: number | null
  budgetMax?: number | null
  urgency?: MucDo
  ownerUserId?: string | null
}): Promise<Lead> {
  const res = await apiClient.post<Lead>('/api/v1/leads', body)
  return res.data
}

export async function capNhatLead(
  id: string,
  body: {
    status?: TrangThaiLead
    interestedProduct?: string | null
    budgetMin?: number | null
    budgetMax?: number | null
    urgency?: MucDo
    ownerUserId?: string | null
    disqualifyReason?: LyDoLoaiLead | null
  },
): Promise<LeadChiTiet> {
  const res = await apiClient.patch<LeadChiTiet>(`/api/v1/leads/${id}`, body)
  return res.data
}

export async function layLichSuDiemLead(id: string): Promise<DiemLead[]> {
  const res = await apiClient.get<DiemLead[]>(`/api/v1/leads/${id}/scores`)
  return res.data
}

export async function chuyenDoiLead(
  id: string,
  body: {
    title?: string
    amount?: number | null
    expectedCloseDate?: string | null
  },
): Promise<ChuyenDoiLeadResult> {
  const res = await apiClient.post<ChuyenDoiLeadResult>(
    `/api/v1/leads/${id}/convert`,
    body,
  )
  return res.data
}

export async function layDanhSachPheu(): Promise<Pheu[]> {
  const res = await apiClient.get<Pheu[]>('/api/v1/pipelines')
  return res.data
}

export async function layDanhSachDeal(params: {
  pipelineId?: string
  stageId?: string
  status?: TrangThaiDeal
  ownerUserId?: string
  contactId?: string
  page?: number
  size?: number
}): Promise<Page<Deal>> {
  const res = await apiClient.get<Page<Deal>>('/api/v1/deals', { params })
  return res.data
}

export async function layChiTietDeal(id: string): Promise<DealChiTiet> {
  const res = await apiClient.get<DealChiTiet>(`/api/v1/deals/${id}`)
  return res.data
}

export async function taoDeal(body: {
  contactId: string
  leadId?: string | null
  pipelineId?: string
  stageId?: string
  title: string
  amount?: number | null
  currency?: string
  expectedCloseDate?: string | null
  ownerUserId?: string | null
}): Promise<Deal> {
  const res = await apiClient.post<Deal>('/api/v1/deals', body)
  return res.data
}

export async function capNhatDeal(
  id: string,
  body: {
    title?: string
    amount?: number | null
    currency?: 'VND'
    expectedCloseDate?: string | null
    ownerUserId?: string | null
  },
): Promise<DealChiTiet> {
  const res = await apiClient.patch<DealChiTiet>(`/api/v1/deals/${id}`, body)
  return res.data
}

export async function chuyenGiaiDoanDeal(
  id: string,
  body: { stageId: string; closeReason?: LyDoThuaDeal | null },
): Promise<DealChiTiet> {
  const res = await apiClient.post<DealChiTiet>(
    `/api/v1/deals/${id}/stage`,
    body,
  )
  return res.data
}

export async function layDanhSachHoatDong(params: {
  contactId?: string
  leadId?: string
  dealId?: string
  type?: LoaiHoatDong
  remindStatus?: TrangThaiNhacViec
  mine?: boolean
  bucket?: 'OVERDUE' | 'TODAY' | 'UPCOMING'
  page?: number
  size?: number
}): Promise<Page<HoatDong>> {
  const res = await apiClient.get<Page<HoatDong>>('/api/v1/activities', {
    params,
  })
  return res.data
}

export async function taoHoatDong(body: {
  contactId: string
  leadId?: string | null
  dealId?: string | null
  type: LoaiHoatDong
  subject?: string | null
  content?: string | null
  outcome?: KetQuaHoatDong
  performedAt?: string | null
  remindAt?: string | null
  remindUserId?: string | null
}): Promise<HoatDong> {
  const res = await apiClient.post<HoatDong>('/api/v1/activities', body)
  return res.data
}

export async function capNhatHoatDong(
  id: string,
  body: {
    subject?: string | null
    content?: string | null
    outcome?: KetQuaHoatDong | null
    remindStatus?: TrangThaiNhacViec
  },
): Promise<HoatDong> {
  const res = await apiClient.patch<HoatDong>(`/api/v1/activities/${id}`, body)
  return res.data
}

export async function laySoViecCanLam(): Promise<{
  overdue: number
  today: number
}> {
  const res = await apiClient.get<{ overdue: number; today: number }>(
    '/api/v1/activities/todo-count',
  )
  return res.data
}
