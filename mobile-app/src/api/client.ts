import axios, { AxiosError, type AxiosRequestConfig, type AxiosResponse } from 'axios'

import {
  clearTokens,
  getAccessToken,
  getApiBaseUrl,
  getRefreshToken,
  setTokens,
} from '@/src/auth/tokenStorage'
import { ApiError, type ApiResponse } from '@/src/types/api'

function sinhTraceId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16)
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

let onSessionExpiredCallback: (() => void) | null = null

export function setOnSessionExpired(cb: (() => void) | null): void {
  onSessionExpiredCallback = cb
}

export const apiClient = axios.create({
  timeout: 20_000,
})

apiClient.interceptors.request.use(async (config) => {
  const baseURL = await getApiBaseUrl()
  config.baseURL = baseURL
  config.headers.set('X-Client-Type', 'mobile')
  config.headers.set('X-Trace-Id', sinhTraceId())
  if (baseURL.includes('ngrok')) {
    config.headers.set('ngrok-skip-browser-warning', 'true')
  }

  const url = config.url ?? ''
  const isPublicPath = url.startsWith('/api/v1/auth/') || url === '/api/v1/plans'
  if (!isPublicPath) {
    const token = await getAccessToken()
    if (token) {
      config.headers.set('Authorization', `Bearer ${token}`)
    }
  }
  return config
})

let dangLamMoi = false
let hangCho: Array<(token: string | null) => void> = []

function giaiPhongHangCho(token: string | null): void {
  hangCho.forEach((tiepTuc) => tiepTuc(token))
  hangCho = []
}

async function lamMoiToken(): Promise<string | null> {
  try {
    const refreshToken = await getRefreshToken()
    if (!refreshToken) return null
    const baseURL = await getApiBaseUrl()
    // Gọi axios trần để tránh tự kích hoạt interceptor 401
    const { data } = await axios.post<ApiResponse<{ accessToken: string }>>(
      `${baseURL}/api/v1/auth/refresh`,
      { refreshToken },
      {
        timeout: 15_000,
        headers: {
          'X-Client-Type': 'mobile',
          'X-Trace-Id': sinhTraceId(),
          ...(baseURL.includes('ngrok') ? { 'ngrok-skip-browser-warning': 'true' } : {}),
        },
      },
    )
    const accessToken = data.data?.accessToken
    if (!accessToken) return null
    await setTokens(accessToken)
    return accessToken
  } catch {
    return null
  }
}

function bocLoi(error: AxiosError<ApiResponse<unknown>>): ApiError {
  const status = error.response?.status ?? 0
  const than = error.response?.data
  const target = `${error.config?.baseURL ?? ''}${error.config?.url ?? ''}`
  const detail = [error.code, error.message].filter(Boolean).join(': ')
  const message =
    than?.message ??
    (status === 0
      ? `Không kết nối được máy chủ (${target || 'chưa rõ URL'}). Chi tiết: ${detail || 'Network Error'}`
      : error.message)
  const traceId =
    than?.traceId ?? (error.config?.headers?.['X-Trace-Id'] as string | undefined) ?? null
  const code = (than as { code?: string | null } | undefined)?.code ?? null
  return new ApiError(message, status, traceId, code, than?.data ?? null)
}

apiClient.interceptors.response.use(
  (response: AxiosResponse<ApiResponse<unknown>>) => {
    if (response.data && typeof response.data === 'object' && 'success' in response.data) {
      response.data = response.data.data as never
    }
    return response
  },
  async (error: AxiosError<ApiResponse<unknown>>) => {
    const yeuCau = error.config as (AxiosRequestConfig & { _daThuLai?: boolean }) | undefined
    const isAuthPath = yeuCau?.url?.startsWith('/api/v1/auth/')

    if (error.response?.status !== 401 || !yeuCau || yeuCau._daThuLai || isAuthPath) {
      return Promise.reject(bocLoi(error))
    }

    yeuCau._daThuLai = true

    if (dangLamMoi) {
      const token = await new Promise<string | null>((resolve) => hangCho.push(resolve))
      if (!token) return Promise.reject(bocLoi(error))
      return apiClient(yeuCau)
    }

    dangLamMoi = true
    const tokenMoi = await lamMoiToken()
    dangLamMoi = false
    giaiPhongHangCho(tokenMoi)

    if (!tokenMoi) {
      await clearTokens()
      onSessionExpiredCallback?.()
      return Promise.reject(bocLoi(error))
    }

    return apiClient(yeuCau)
  },
)
