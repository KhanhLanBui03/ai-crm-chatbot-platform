import { apiClient } from '@/src/api/client'
import type { CauHinhWidget } from '@/src/types/schema'

export interface KetQuaThuChatbot {
  answer: string
  citations: {
    documentId: string | null
    title: string | null
    snippet: string | null
  }[]
  handoff: boolean
  refused: boolean
}

export async function layCauHinhWidget(): Promise<CauHinhWidget> {
  const res = await apiClient.get<CauHinhWidget>('/api/v1/widget-config')
  return res.data
}

export async function sinhMaNhungWidget(): Promise<CauHinhWidget> {
  const res = await apiClient.post<CauHinhWidget>('/api/v1/widget-config')
  return res.data
}

export async function luuCauHinhWidget(body: {
  primaryColor?: string | null
  position?: 'BOTTOM_RIGHT' | 'BOTTOM_LEFT'
  greetingMessage?: string | null
  displayName?: string | null
  avatarUrl?: string | null
  allowedDomains?: string[]
  isActive?: boolean
}): Promise<CauHinhWidget> {
  const res = await apiClient.put<CauHinhWidget>('/api/v1/widget-config', body)
  return res.data
}

export async function layMaNhungWidget(): Promise<{
  publicKey: string
  snippet: string
}> {
  const res = await apiClient.get<{ publicKey: string; snippet: string }>(
    '/api/v1/widget-config/snippet',
  )
  return res.data
}

export async function thuChatbotWidget(body: {
  message: string
  history: { role: 'user' | 'assistant'; content: string }[]
}): Promise<KetQuaThuChatbot> {
  const res = await apiClient.post<KetQuaThuChatbot>(
    '/api/v1/widget-config/test-chat',
    body,
    { timeout: 90_000 },
  )
  return res.data
}
