import { apiClient } from '@/src/api/client'
import type {
  BacPheu,
  DiemHoiThoaiNgay,
  HieuQuaAi,
  KyPhanCum,
  LoaiBaoCao,
  NguonLead,
  ThongKeChuDe,
  TongQuan,
} from '@/src/types/schema'

export async function layTongQuan(params: {
  from: string
  to: string
}): Promise<TongQuan> {
  const res = await apiClient.get<TongQuan>('/api/v1/analytics/overview', {
    params,
  })
  return res.data
}

export async function layHoiThoaiTheoNgay(params: {
  from: string
  to: string
  groupBy?: 'day' | 'channel' | 'status'
}): Promise<DiemHoiThoaiNgay[]> {
  const res = await apiClient.get<DiemHoiThoaiNgay[]>(
    '/api/v1/analytics/conversations',
    { params },
  )
  return res.data
}

export async function layPheuChuyenDoi(params: {
  from: string
  to: string
  leadSource?: NguonLead
}): Promise<BacPheu[]> {
  const res = await apiClient.get<BacPheu[]>('/api/v1/analytics/funnel', {
    params,
  })
  return res.data
}

export async function layThongKeChuDe(params: {
  dimension: 'INTENT' | 'CLUSTER'
  from: string
  to: string
}): Promise<ThongKeChuDe[]> {
  const res = await apiClient.get<ThongKeChuDe[]>('/api/v1/analytics/topics', {
    params,
  })
  return res.data
}

export async function layKyPhanCum(): Promise<KyPhanCum | null> {
  const res = await apiClient.get<KyPhanCum | null>(
    '/api/v1/analytics/topics/cluster-run',
  )
  return res.data
}

export async function layHieuQuaAi(params: {
  from?: string
  to?: string
  modelVersion?: string
}): Promise<HieuQuaAi> {
  const res = await apiClient.get<HieuQuaAi>(
    '/api/v1/analytics/ai-performance',
    { params },
  )
  return res.data
}

export async function xuatBaoCaoCsv(body: {
  reportType: LoaiBaoCao
  format?: 'CSV' | 'XLSX'
  params?: Record<string, unknown>
  confirmPersonalData?: boolean
}): Promise<string> {
  const res = await apiClient.post<string>('/api/v1/reports/exports', {
    format: 'CSV',
    ...body,
  }, { responseType: 'text' })
  return typeof res.data === 'string' ? res.data : JSON.stringify(res.data)
}
