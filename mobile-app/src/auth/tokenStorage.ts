import Constants from 'expo-constants'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

const ACCESS_KEY = 'crm_access_token'
const REFRESH_KEY = 'crm_refresh_token'
const API_URL_KEY = 'crm_api_base_url'

let accessMemCache: string | null = null
let refreshMemCache: string | null = null
let apiUrlMemCache: string | null = null

export function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '').replace(/\/api\/v1$/i, '')
}

export function getDefaultApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim()
  if (envUrl) return normalizeBaseUrl(envUrl)

  const rawHost =
    Constants.expoConfig?.hostUri ??
    (Constants as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig?.debuggerHost ??
    Constants.linkingUri
  if (rawHost) {
    const cleaned = rawHost.replace(/^[a-z]+:\/\//i, '').split('/')[0]
    const host = cleaned?.split(':')[0]?.trim()
    if (
      host &&
      host !== 'localhost' &&
      host !== '127.0.0.1' &&
      !host.endsWith('.exp.direct')
    ) {
      return `http://${host}:8080`
    }
  }

  return Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080'
}

export async function getApiBaseUrl(): Promise<string> {
  if (apiUrlMemCache) return apiUrlMemCache
  try {
    const stored = await SecureStore.getItemAsync(API_URL_KEY)
    if (stored && stored.trim()) {
      apiUrlMemCache = normalizeBaseUrl(stored)
      return apiUrlMemCache
    }
  } catch {
    // Fallback sang mặc định nếu thiết bị chưa đọc được SecureStore
  }
  return getDefaultApiBaseUrl()
}

export async function setCustomApiBaseUrl(url: string | null): Promise<void> {
  if (!url || !url.trim()) {
    apiUrlMemCache = null
    await SecureStore.deleteItemAsync(API_URL_KEY)
    return
  }
  const clean = normalizeBaseUrl(url)
  apiUrlMemCache = clean
  await SecureStore.setItemAsync(API_URL_KEY, clean)
}

export async function getStoredCustomApiBaseUrl(): Promise<string | null> {
  if (apiUrlMemCache) return apiUrlMemCache
  try {
    const stored = await SecureStore.getItemAsync(API_URL_KEY)
    apiUrlMemCache = stored ? normalizeBaseUrl(stored) : null
    return apiUrlMemCache
  } catch {
    return null
  }
}

export async function getAccessToken(): Promise<string | null> {
  if (accessMemCache) return accessMemCache
  try {
    accessMemCache = await SecureStore.getItemAsync(ACCESS_KEY)
    return accessMemCache
  } catch {
    return null
  }
}

export async function getRefreshToken(): Promise<string | null> {
  if (refreshMemCache) return refreshMemCache
  try {
    refreshMemCache = await SecureStore.getItemAsync(REFRESH_KEY)
    return refreshMemCache
  } catch {
    return null
  }
}

export async function setTokens(accessToken: string, refreshToken?: string | null): Promise<void> {
  accessMemCache = accessToken
  await SecureStore.setItemAsync(ACCESS_KEY, accessToken)
  if (refreshToken) {
    refreshMemCache = refreshToken
    await SecureStore.setItemAsync(REFRESH_KEY, refreshToken)
  }
}

export async function clearTokens(): Promise<void> {
  accessMemCache = null
  refreshMemCache = null
  await Promise.allSettled([
    SecureStore.deleteItemAsync(ACCESS_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
  ])
}
