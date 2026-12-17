import { ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { useDangNhapMutation, useDangXuatMutation, useXacThucDangNhap2faMutation } from '@/api/auth'
import { laLoiTruyVan } from '@/api/baseQuery'
import { dangNhap } from '@/app/store/authSlice'
import { useAppDispatch } from '@/app/store/hooks'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AuthLayout } from '@/features/auth/AuthLayout'
import type { KetQuaDangNhap } from '@/types/schema'

const KHOA_GHI_NHO_TRANG_THAI = 'auth_ghi_nho_dang_nhap'
const KHOA_GHI_NHO_EMAIL = 'auth_ghi_nho_email'

type CheDoDangNhap = 'TENANT' | 'ADMIN'

function AdminAuthShell({
  tieuDe,
  phuDe,
  chanTrang,
  children,
}: {
  tieuDe: string
  phuDe?: React.ReactNode
  chanTrang?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="bg-background text-foreground flex min-h-screen overflow-x-hidden">
      <div className="bg-primary/6 hidden w-[400px] shrink-0 flex-col justify-between border-r p-8 lg:flex xl:w-[500px] xl:p-12">
        <div className="flex items-center gap-2.5">
          <div className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-md">
            <ShieldCheck className="size-[18px]" />
          </div>
          <span className="text-base font-semibold tracking-tight">CRM AI · Platform Admin</span>
        </div>

        <div className="flex flex-col gap-4">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-700">
            <ShieldCheck className="size-3.5" />
            SYSTEM ADMIN PORTAL · INTERNAL ONLY
          </span>
          <h1 className="text-foreground text-3xl leading-tight font-semibold tracking-tight text-pretty">
            Cổng Quản trị & Vận hành Nền tảng SaaS
          </h1>
          <p className="text-muted-foreground max-w-[400px] text-sm leading-relaxed text-pretty">
            Khu vực dành riêng cho Quản trị viên Hệ thống để giám sát doanh nghiệp thuê bao, gói
            dịch vụ, đối soát thanh toán VietQR và tài nguyên AI.
          </p>
        </div>

        <p className="text-muted-foreground text-xs">
          Doanh nghiệp thuê vui lòng đăng nhập tại cổng khách hàng{' '}
          <Link to="/dang-nhap" className="text-primary font-medium hover:underline">
            /dang-nhap
          </Link>
          .
        </p>
      </div>

      <div className="flex min-w-0 flex-1 items-center justify-center p-4 sm:p-6 xl:p-12">
        <div className="bg-card text-card-foreground w-full max-w-md rounded-xl border p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex flex-col gap-1.5">
            <div className="mb-1 flex items-center gap-2 text-xs font-medium text-amber-700 lg:hidden">
              <ShieldCheck className="size-4" />
              SYSTEM ADMIN PORTAL
            </div>
            <h2 className="text-foreground text-2xl font-semibold tracking-tight">{tieuDe}</h2>
            {phuDe && <div className="text-muted-foreground text-sm">{phuDe}</div>}
          </div>

          {children}

          {chanTrang && (
            <p className="text-muted-foreground mt-6 text-xs leading-relaxed">{chanTrang}</p>
          )}
        </div>
      </div>
    </div>
  )
}

/** SCR003 — bản chuyển từ artboard "Đăng nhập" ở canvas Nền tảng và tài khoản. */
export function LoginPage({ cheDo = 'TENANT' }: { cheDo?: CheDoDangNhap }) {
  const laCongAdmin = cheDo === 'ADMIN'
  const [ghiNho, datGhiNho] = useState<boolean>(() => {
    try {
      // Dọn dẹp key mật khẩu cũ nếu còn sót từ phiên trước
      localStorage.removeItem('auth_ghi_nho_mat_khau')
      return !laCongAdmin && localStorage.getItem(KHOA_GHI_NHO_TRANG_THAI) === 'true'
    } catch {
      return false
    }
  })
  const [email, datEmail] = useState(() => {
    if (laCongAdmin) return ''
    try {
      return localStorage.getItem(KHOA_GHI_NHO_EMAIL) || ''
    } catch {
      return ''
    }
  })
  const [matKhau, datMatKhau] = useState('')
  const [mfaToken, datMfaToken] = useState<string | null>(null)
  const [ma2fa, datMa2fa] = useState('')
  const [loiCong, datLoiCong] = useState<string | null>(null)
  const dispatch = useAppDispatch()
  const dieuHuong = useNavigate()
  const viTri = useLocation()

  const [guiDangNhap, ketQua] = useDangNhapMutation()
  const [xacThuc2fa, ketQua2fa] = useXacThucDangNhap2faMutation()
  const [guiDangXuat] = useDangXuatMutation()

  function hoanTatSauDangNhap(kq: KetQuaDangNhap) {
    const laAdmin =
      kq.nguoiDung.roleCode === 'PLATFORM_ADMIN' || kq.nguoiDung.scope === 'PLATFORM'

    if (laCongAdmin && !laAdmin) {
      void guiDangXuat().catch(() => { })
      datLoiCong('Tài khoản này không có quyền Quản trị Nền tảng. Vui lòng đăng nhập tại cổng Doanh nghiệp.')
      datMfaToken(null)
      return
    }
    if (!laCongAdmin && laAdmin) {
      void guiDangXuat().catch(() => { })
      datLoiCong('Tài khoản Quản trị Nền tảng vui lòng đăng nhập tại cổng Quản trị (/admin/dang-nhap).')
      datMfaToken(null)
      return
    }

    datLoiCong(null)
    try {
      localStorage.removeItem('auth_ghi_nho_mat_khau')
      if (!laCongAdmin && ghiNho) {
        localStorage.setItem(KHOA_GHI_NHO_TRANG_THAI, 'true')
        localStorage.setItem(KHOA_GHI_NHO_EMAIL, email)
      } else {
        localStorage.removeItem(KHOA_GHI_NHO_TRANG_THAI)
        localStorage.removeItem(KHOA_GHI_NHO_EMAIL)
      }
    } catch {
      // Tránh gián đoạn nếu môi trường chặn localStorage
    }

    dispatch(dangNhap({ accessToken: kq.accessToken, nguoiDung: kq.nguoiDung, ghiNho }))
    const tu = (viTri.state as { tu?: string } | null)?.tu
    const dichDen = laAdmin
      ? (tu && tu.startsWith('/admin') ? tu : '/admin/tong-quan')
      : (tu && !tu.startsWith('/admin') ? tu : '/hop-thu')
    dieuHuong(dichDen, { replace: true })
  }

  async function xuLyGui(su: React.FormEvent) {
    su.preventDefault()
    datLoiCong(null)
    try {
      const kq = await guiDangNhap({ email, password: matKhau, rememberMe: ghiNho }).unwrap()
      if (kq.mfaRequired && kq.mfaToken) {
        datMfaToken(kq.mfaToken)
        datMa2fa('')
        return
      }
      hoanTatSauDangNhap(kq)
    } catch {
      // Lỗi đã nằm trong `ketQua.error`
    }
  }

  async function xuLyXacThuc2fa(su: React.FormEvent) {
    su.preventDefault()
    if (!mfaToken) return
    datLoiCong(null)
    try {
      const kq = await xacThuc2fa({ mfaToken, code: ma2fa.trim() }).unwrap()
      hoanTatSauDangNhap(kq)
    } catch {
      // Lỗi đã nằm trong `ketQua2fa.error`
    }
  }

  const KhungBao = laCongAdmin ? AdminAuthShell : AuthLayout
  const thongBaoLoiDangNhap =
    loiCong ??
    (ketQua.isError
      ? laLoiTruyVan(ketQua.error)
        ? ketQua.error.message
        : 'Không đăng nhập được. Thử lại sau ít phút.'
      : null)

  if (mfaToken) {
    return (
      <KhungBao
        tieuDe="Xác thực 2 lớp (2FA)"
        phuDe="Mở ứng dụng Google Authenticator / Microsoft Authenticator trên điện thoại và nhập mã 6 chữ số."
        chanTrang="Mã đổi mỗi 30 giây. Tối đa 5 lần nhập sai trước khi phiên hết hiệu lực."
      >
        <form className="flex flex-col gap-4" onSubmit={xuLyXacThuc2fa} noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ma-2fa">Mã xác thực 6 số</Label>
            <Input
              id="ma-2fa"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              className="text-center font-mono text-lg tracking-[0.35em]"
              value={ma2fa}
              onChange={(e) => datMa2fa(e.target.value.replace(/\D/g, '').slice(0, 6))}
              aria-invalid={ketQua2fa.isError}
              autoFocus
            />
            {ketQua2fa.isError && (
              <span className="text-destructive text-xs leading-relaxed">
                {laLoiTruyVan(ketQua2fa.error)
                  ? ketQua2fa.error.message
                  : 'Mã xác thực không hợp lệ. Vui lòng thử lại.'}
              </span>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={ketQua2fa.isLoading || ma2fa.length !== 6}
          >
            {ketQua2fa.isLoading ? 'Đang xác thực…' : 'Xác nhận đăng nhập'}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              datMfaToken(null)
              datMa2fa('')
            }}
          >
            Quay lại đăng nhập bằng mật khẩu
          </Button>
        </form>
      </KhungBao>
    )
  }

  return (
    <KhungBao
      tieuDe={laCongAdmin ? 'Đăng nhập Quản trị Hệ thống' : 'Đăng nhập'}
      phuDe={
        laCongAdmin ? (
          'Nhập tài khoản Quản trị viên Nền tảng để tiếp tục.'
        ) : (
          <>
            Chưa có tài khoản?{' '}
            <Link to="/dang-ky" className="text-primary hover:underline">
              Đăng ký doanh nghiệp
            </Link>
          </>
        )
      }
      chanTrang={
        laCongAdmin
          ? 'Mọi phiên truy cập Cổng Quản trị đều được ghi nhận vào nhật ký bảo mật hệ thống.'
          : 'Phiên đăng nhập ghi lại địa chỉ IP và trình duyệt để bạn tự thu hồi được ở mục Bảo mật.'
      }
    >
      <form className="flex flex-col gap-4" onSubmit={xuLyGui} noValidate>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">{laCongAdmin ? 'Email quản trị viên' : 'Email công việc'}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            placeholder={laCongAdmin ? 'admin@platform.vn' : undefined}
            value={email}
            onChange={(e) => datEmail(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="mat-khau">Mật khẩu</Label>
          </div>
          <Input
            id="mat-khau"
            type="password"
            autoComplete="current-password"
            value={matKhau}
            onChange={(e) => datMatKhau(e.target.value)}
            aria-invalid={Boolean(thongBaoLoiDangNhap)}
          />
          {thongBaoLoiDangNhap && (
            <span className="text-destructive text-xs leading-relaxed">
              {thongBaoLoiDangNhap}
            </span>
          )}
        </div>

        {!laCongAdmin && (
          <div className="flex items-center justify-between pt-0.5">
            <div className="flex items-center gap-2">
              <Checkbox
                id="ghi-nho-tai-khoan"
                checked={ghiNho}
                onCheckedChange={(checked) => datGhiNho(checked === true)}
              />
              <Label
                htmlFor="ghi-nho-tai-khoan"
                className="text-xs font-normal text-muted-foreground cursor-pointer select-none leading-none"
              >
                Ghi nhớ đăng nhập
              </Label>
            </div>
            <Link to="/quen-mat-khau" className="text-primary text-[13px] hover:underline">
              Quên mật khẩu?
            </Link>
          </div>
        )}

        <Button type="submit" size="lg" className="w-full mt-1" disabled={ketQua.isLoading}>
          {ketQua.isLoading
            ? 'Đang đăng nhập…'
            : laCongAdmin
              ? 'Đăng nhập Cổng Quản trị'
              : 'Đăng nhập'}
        </Button>
      </form>
    </KhungBao>
  )
}

export function AdminLoginPage() {
  return <LoginPage cheDo="ADMIN" />
}
