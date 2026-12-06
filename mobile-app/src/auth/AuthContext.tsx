import { useQueryClient } from '@tanstack/react-query'
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'

import * as authApi from '@/src/api/auth'
import { setOnSessionExpired } from '@/src/api/client'
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from '@/src/auth/tokenStorage'
import type { NguoiDungHienTai } from '@/src/types/schema'

interface AuthContextValue {
  nguoiDung: NguoiDungHienTai | null
  dangKhoiTao: boolean
  dangNhap: (
    email: string,
    password: string,
  ) => Promise<{ mfaRequired: boolean; mfaToken?: string }>
  xacThuc2fa: (mfaToken: string, code: string) => Promise<void>
  dangXuat: () => Promise<void>
  lamMoiHoSo: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()
  const [nguoiDung, setNguoiDung] = useState<NguoiDungHienTai | null>(null)
  const [dangKhoiTao, setDangKhoiTao] = useState(true)

  const xoaPhien = useCallback(async () => {
    await clearTokens()
    queryClient.clear()
    setNguoiDung(null)
  }, [queryClient])

  useEffect(() => {
    setOnSessionExpired(() => {
      void xoaPhien()
    })
    return () => setOnSessionExpired(null)
  }, [xoaPhien])

  useEffect(() => {
    let huy = false
    async function khoiPhuc() {
      try {
        const token = await getAccessToken()
        const refresh = await getRefreshToken()
        if (!token && !refresh) {
          return
        }
        const hoSo = await authApi.layHoSoCuaToi()
        if (!huy) {
          setNguoiDung(hoSo)
        }
      } catch {
        if (!huy) {
          await clearTokens()
          setNguoiDung(null)
        }
      } finally {
        if (!huy) setDangKhoiTao(false)
      }
    }
    void khoiPhuc()
    return () => {
      huy = true
    }
  }, [])

  const dangNhap = useCallback(async (email: string, password: string) => {
    const res = await authApi.dangNhap({ email, password })
    if (res.mfaRequired && res.mfaToken) {
      return { mfaRequired: true, mfaToken: res.mfaToken }
    }
    await setTokens(res.accessToken, res.refreshToken)
    setNguoiDung(res.nguoiDung)
    return { mfaRequired: false }
  }, [])

  const xacThuc2fa = useCallback(async (mfaToken: string, code: string) => {
    const res = await authApi.xacThucDangNhap2fa({ mfaToken, code })
    await setTokens(res.accessToken, res.refreshToken)
    setNguoiDung(res.nguoiDung)
  }, [])

  const dangXuat = useCallback(async () => {
    try {
      const refresh = await getRefreshToken()
      await authApi.dangXuat(refresh)
    } catch {
      // Vẫn xóa phiên cục bộ kể cả khi mạng lỗi
    } finally {
      await xoaPhien()
    }
  }, [xoaPhien])

  const lamMoiHoSo = useCallback(async () => {
    const hoSo = await authApi.layHoSoCuaToi()
    setNguoiDung(hoSo)
  }, [])

  return (
    <AuthContext.Provider
      value={{ nguoiDung, dangKhoiTao, dangNhap, xacThuc2fa, dangXuat, lamMoiHoSo }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth phải dùng bên trong AuthProvider')
  return ctx
}
