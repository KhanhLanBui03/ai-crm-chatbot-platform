import { apiClient } from '@/src/api/client'
import type {
  DangKyResult,
  KetQuaDangNhap,
  NguoiDungHienTai,
} from '@/src/types/schema'

export interface KetQuaDangNhap2fa extends KetQuaDangNhap {
  mfaRequired?: boolean
  mfaToken?: string
}

export interface TrangThai2fa {
  enabled: boolean
  enabledAt: string | null
}

export interface ThietLap2fa {
  secret: string
  otpauthUri: string
  qrDataUrl: string
  issuer: string
  accountEmail: string
}

export async function dangNhap(body: {
  email: string
  password: string
}): Promise<KetQuaDangNhap2fa> {
  const res = await apiClient.post<KetQuaDangNhap2fa>('/api/v1/auth/login', body)
  return res.data
}

export async function xacThucDangNhap2fa(body: {
  mfaToken: string
  code: string
}): Promise<KetQuaDangNhap> {
  const res = await apiClient.post<KetQuaDangNhap>('/api/v1/auth/login/verify-2fa', body)
  return res.data
}

export async function layTrangThai2fa(): Promise<TrangThai2fa> {
  const res = await apiClient.get<TrangThai2fa>('/api/v1/me/2fa/status')
  return res.data
}

export async function batDauCaiDat2fa(): Promise<ThietLap2fa> {
  const res = await apiClient.post<ThietLap2fa>('/api/v1/me/2fa/setup')
  return res.data
}

export async function kichHoat2fa(code: string): Promise<TrangThai2fa> {
  const res = await apiClient.post<TrangThai2fa>('/api/v1/me/2fa/enable', { code })
  return res.data
}

export async function tat2fa(code: string): Promise<TrangThai2fa> {
  const res = await apiClient.post<TrangThai2fa>('/api/v1/me/2fa/disable', { code })
  return res.data
}

export async function dangKy(body: {
  companyName: string
  industry?: string | null
  fullName: string
  email: string
  password: string
  timezone?: string
  acceptedTerms: boolean
  otpCode?: string
}): Promise<DangKyResult> {
  const res = await apiClient.post<DangKyResult>('/api/v1/auth/register', body)
  return res.data
}

export async function xacThucEmail(body: { token: string }): Promise<void> {
  await apiClient.post('/api/v1/auth/verify-email', body)
}

export async function guiLaiThuXacThuc(body: {
  email: string
}): Promise<void> {
  await apiClient.post('/api/v1/auth/resend-verification', body)
}

export async function dangXuat(refreshToken?: string | null): Promise<void> {
  await apiClient.post(
    '/api/v1/auth/logout',
    refreshToken ? { refreshToken } : {},
  )
}

export async function layHoSoCuaToi(): Promise<NguoiDungHienTai> {
  const res = await apiClient.get<NguoiDungHienTai>('/api/v1/me')
  return res.data
}

export async function quenMatKhau(body: { email: string }): Promise<void> {
  await apiClient.post('/api/v1/auth/forgot-password', body)
}

export async function guiOtp(body: {
  email: string
  companyName?: string
  purpose: 'FORGOT_PASSWORD' | 'REGISTER'
}): Promise<void> {
  await apiClient.post('/api/v1/auth/send-otp', body)
}

export async function xacThucOtp(body: {
  email: string
  otpCode: string
  purpose: 'FORGOT_PASSWORD' | 'REGISTER'
}): Promise<{ valid: boolean; resetToken?: string }> {
  const res = await apiClient.post<{ valid: boolean; resetToken?: string }>(
    '/api/v1/auth/verify-otp',
    body,
  )
  return res.data
}

export async function datLaiMatKhau(body: {
  email?: string
  otpCode?: string
  token?: string
  newPassword: string
}): Promise<void> {
  await apiClient.post('/api/v1/auth/reset-password', body)
}
