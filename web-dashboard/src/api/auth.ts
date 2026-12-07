import { apiSlice } from '@/api/apiSlice'
import type { DangKyResult, KetQuaDangNhap, NguoiDungHienTai } from '@/types/schema'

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

export interface ThanDangNhap {
  email: string
  password: string
  rememberMe?: boolean
}

export interface ThanDangKy {
  companyName: string
  industry?: string | null
  fullName: string
  email: string
  password: string
  timezone?: string
  acceptedTerms: boolean
  otpCode?: string
}

export interface ThanGuiOtp {
  email: string
  companyName?: string
  purpose?: 'REGISTER' | 'FORGOT_PASSWORD'
}

export interface ThanXacThucOtp {
  email: string
  otpCode: string
  purpose?: 'REGISTER' | 'FORGOT_PASSWORD'
}

export interface KetQuaXacThucOtp {
  valid: boolean
  resetToken?: string
}

export interface ThanDatLaiMatKhau {
  email?: string
  otpCode?: string
  token?: string
  newPassword: string
}

export interface ThanQuenMatKhau {
  email: string
}

/**
 * Xác thực và vòng đời tài khoản — SCR001–SCR005.
 *
 * Không endpoint nào ở đây `providesTags` hay `invalidatesTags`: chúng chạy **trước** khi có
 * phiên đăng nhập, nên không có cache nào của người dùng để làm mới. Gắn nhãn vào chỉ khiến các
 * truy vấn của phiên trước đó (nếu tab còn mở) nạp lại bằng token đã hết hiệu lực.
 */
export const authApi = apiSlice.injectEndpoints({
  endpoints: (build) => ({
    dangNhap: build.mutation<KetQuaDangNhap2fa, ThanDangNhap>({
      query: (than) => ({ url: '/api/v1/auth/login', method: 'POST', body: than }),
    }),

    xacThucDangNhap2fa: build.mutation<KetQuaDangNhap, { mfaToken: string; code: string }>({
      query: (than) => ({ url: '/api/v1/auth/login/verify-2fa', method: 'POST', body: than }),
    }),

    trangThai2fa: build.query<TrangThai2fa, void>({
      query: () => ({ url: '/api/v1/me/2fa/status' }),
      providesTags: [{ type: 'NguoiDung', id: '2FA' }],
    }),

    batDau2fa: build.mutation<ThietLap2fa, void>({
      query: () => ({ url: '/api/v1/me/2fa/setup', method: 'POST' }),
    }),

    kichHoat2fa: build.mutation<TrangThai2fa, { code: string }>({
      query: (than) => ({ url: '/api/v1/me/2fa/enable', method: 'POST', body: than }),
      invalidatesTags: [{ type: 'NguoiDung', id: '2FA' }, { type: 'NguoiDung', id: 'TOI' }],
    }),

    tat2fa: build.mutation<TrangThai2fa, { code: string }>({
      query: (than) => ({ url: '/api/v1/me/2fa/disable', method: 'POST', body: than }),
      invalidatesTags: [{ type: 'NguoiDung', id: '2FA' }, { type: 'NguoiDung', id: 'TOI' }],
    }),

    guiOtp: build.mutation<null, ThanGuiOtp>({
      query: (than) => ({ url: '/api/v1/auth/send-otp', method: 'POST', body: than }),
    }),

    xacThucOtp: build.mutation<KetQuaXacThucOtp, ThanXacThucOtp>({
      query: (than) => ({ url: '/api/v1/auth/verify-otp', method: 'POST', body: than }),
    }),

    // ── SCR001 — đăng ký doanh nghiệp ─────────────────────────────────────────
    /** Không gửi `slug`: máy chủ sinh từ `companyName` rồi tự bảo đảm duy nhất. */
    dangKy: build.mutation<DangKyResult, ThanDangKy>({
      query: (than) => ({ url: '/api/v1/auth/register', method: 'POST', body: than }),
    }),

    // ── SCR002 — xác thực địa chỉ thư ─────────────────────────────────────────
    xacThucThu: build.mutation<null, { token: string }>({
      query: (than) => ({ url: '/api/v1/auth/verify-email', method: 'POST', body: than }),
    }),

    guiLaiThuXacThuc: build.mutation<null, { email: string }>({
      query: (than) => ({
        url: '/api/v1/auth/resend-verification',
        method: 'POST',
        body: than,
      }),
    }),

    // ── SCR004 · SCR005 — quên và đặt lại mật khẩu ────────────────────────────
    quenMatKhau: build.mutation<null, ThanQuenMatKhau>({
      query: (than) => ({ url: '/api/v1/auth/forgot-password', method: 'POST', body: than }),
    }),

    datLaiMatKhau: build.mutation<null, ThanDatLaiMatKhau>({
      query: (than) => ({ url: '/api/v1/auth/reset-password', method: 'POST', body: than }),
    }),

    /** Đăng xuất: thu hồi refresh token và xóa phiên */
    dangXuat: build.mutation<null, void>({
      query: () => ({ url: '/api/v1/auth/logout', method: 'POST' }),
    }),

    /** Hồ sơ của chính người đang đăng nhập. Máy chủ đọc tenant từ JWT, không nhận tham số nào. */
    hoSoCuaToi: build.query<NguoiDungHienTai, void>({
      query: () => ({ url: '/api/v1/me' }),
      providesTags: [{ type: 'NguoiDung', id: 'TOI' }],
    }),
  }),
})

export const {
  useDangNhapMutation,
  useXacThucDangNhap2faMutation,
  useTrangThai2faQuery,
  useBatDau2faMutation,
  useKichHoat2faMutation,
  useTat2faMutation,
  useGuiOtpMutation,
  useXacThucOtpMutation,
  useDangKyMutation,
  useXacThucThuMutation,
  useGuiLaiThuXacThucMutation,
  useQuenMatKhauMutation,
  useDatLaiMatKhauMutation,
  useDangXuatMutation,
  useHoSoCuaToiQuery,
} = authApi
