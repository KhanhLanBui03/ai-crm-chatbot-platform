import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { Copy, KeyRound, ShieldAlert, ShieldCheck, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import {
  type ThietLap2fa,
  useBatDau2faMutation,
  useKichHoat2faMutation,
  useTat2faMutation,
  useTrangThai2faQuery,
} from '@/api/auth'
import { laLoiTruyVan } from '@/api/baseQuery'
import { useAppSelector } from '@/app/store/hooks'
import { DetailPage, HangThongTin } from '@/components/layout/DetailPage'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { StatusChip } from '@/components/ui/status-chip'

export function SecurityPage() {
  const nguoiDung = useAppSelector((s) => s.auth.nguoiDung)
  const laAdmin = nguoiDung?.roleCode === 'PLATFORM_ADMIN' || nguoiDung?.scope === 'PLATFORM'

  const trangThai = useTrangThai2faQuery()
  const [batDauSetup, kqSetup] = useBatDau2faMutation()
  const [kichHoat, kqKichHoat] = useKichHoat2faMutation()
  const [tat2fa, kqTat] = useTat2faMutation()

  const [thietLap, datThietLap] = useState<ThietLap2fa | null>(null)
  const [maXacNhan, datMaXacNhan] = useState('')
  const [maDeTat, datMaDeTat] = useState('')

  const daBat = trangThai.data?.enabled ?? false

  const khoiTaoQr = async () => {
    try {
      const kq = await batDauSetup().unwrap()
      datThietLap(kq)
      datMaXacNhan('')
    } catch (e) {
      toast.error(laLoiTruyVan(e) ? e.message : 'Không thể khởi tạo mã QR 2FA.')
    }
  }

  const saoChepSecret = async () => {
    if (!thietLap?.secret) return
    await navigator.clipboard.writeText(thietLap.secret)
    toast.success('Đã sao chép khoá bí mật TOTP')
  }

  const xuLyKichHoat = async (su: React.FormEvent) => {
    su.preventDefault()
    try {
      await kichHoat({ code: maXacNhan.trim() }).unwrap()
      datThietLap(null)
      datMaXacNhan('')
      toast.success('Đã bật xác thực 2 lớp (Google Authenticator).')
    } catch (e) {
      toast.error(laLoiTruyVan(e) ? e.message : 'Mã xác thực 6 số chưa đúng.')
    }
  }

  const xuLyTat = async (su: React.FormEvent) => {
    su.preventDefault()
    try {
      await tat2fa({ code: maDeTat.trim() }).unwrap()
      datMaDeTat('')
      toast.success('Đã tắt xác thực 2 lớp.')
    } catch (e) {
      toast.error(laLoiTruyVan(e) ? e.message : 'Mã xác thực 6 số chưa đúng.')
    }
  }

  return (
    <DetailPage
      quayLai={
        laAdmin
          ? { duongDan: '/admin/tong-quan', nhan: 'Tổng quan' }
          : { duongDan: '/cai-dat', nhan: 'Cài đặt' }
      }
      tieuDe="Bảo mật tài khoản (2FA)"
      phuDe="Thêm bước nhập mã 6 số từ Google / Microsoft Authenticator khi đăng nhập."
      chip={
        <StatusChip sacThai={daBat ? 'success' : 'neutral'}>
          {daBat ? 'Đang bật 2FA' : 'Chưa bật 2FA'}
        </StatusChip>
      }
      dangTai={trangThai.isLoading}
      tabHienTai="totp"
      onDoiTab={() => {}}
      tab={[
        {
          khoa: 'totp',
          nhan: 'Xác thực 2 lớp (TOTP)',
          noiDung: (
            <div className="flex max-w-xl flex-col gap-5">
              {daBat ? (
                <>
                  <Alert>
                    <ShieldCheck />
                    <AlertDescription>
                      Tài khoản đang được bảo vệ bởi xác thực 2 lớp. Sau khi nhập đúng email và
                      mật khẩu, bạn cần nhập thêm mã 6 số trong ứng dụng Authenticator.
                    </AlertDescription>
                  </Alert>

                  <form
                    onSubmit={xuLyTat}
                    className="flex flex-col gap-3 rounded-lg border p-4"
                  >
                    <div className="flex items-center gap-2 font-medium text-sm">
                      <ShieldAlert className="text-destructive size-4" />
                      Tắt xác thực 2 lớp
                    </div>
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      Nhập mã 6 số hiện tại trên app Authenticator để xác nhận tắt bảo mật 2 lớp.
                    </p>
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="tat-2fa">Mã 6 số hiện tại</Label>
                        <Input
                          id="tat-2fa"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="000000"
                          className="w-40 font-mono tracking-widest"
                          value={maDeTat}
                          onChange={(e) => datMaDeTat(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        />
                      </div>
                      <Button
                        type="submit"
                        variant="destructive"
                        disabled={kqTat.isLoading || maDeTat.length !== 6}
                      >
                        {kqTat.isLoading ? 'Đang tắt…' : 'Tắt 2FA'}
                      </Button>
                    </div>
                  </form>
                </>
              ) : !thietLap ? (
                <div className="flex flex-col gap-4 rounded-lg border p-5">
                  <div className="flex items-start gap-3">
                    <Smartphone className="text-primary mt-0.5 size-5 shrink-0" />
                    <div className="flex flex-col gap-1">
                      <h3 className="text-sm font-semibold">Cài đặt Google / Microsoft Authenticator</h3>
                      <p className="text-muted-foreground text-xs leading-relaxed">
                        Mỗi lần đăng nhập, hệ thống sẽ yêu cầu mã 6 chữ số thay đổi mỗi 30 giây
                        ngay trên điện thoại của bạn (hoạt động cả khi không có mạng).
                      </p>
                    </div>
                  </div>
                  <div>
                    <Button onClick={() => void khoiTaoQr()} disabled={kqSetup.isLoading}>
                      {kqSetup.isLoading ? 'Đang tạo mã QR…' : 'Bật xác thực 2 lớp'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-4 rounded-lg border p-5">
                  <div className="flex flex-col gap-1">
                    <h3 className="text-sm font-semibold">Bước 1: Quét mã QR trên ứng dụng Authenticator</h3>
                    <p className="text-muted-foreground text-xs">
                      Mở Google Authenticator → dấu <strong>+</strong> → Quét mã QR bên dưới (hoặc
                      nhập tay khoá bí mật).
                    </p>
                  </div>

                  <div className="flex justify-center rounded-lg border bg-white p-4">
                    <img
                      src={thietLap.qrDataUrl}
                      alt="Mã QR 2FA"
                      className="size-48 object-contain"
                    />
                  </div>

                  <div className="bg-muted/50 flex items-center justify-between gap-2 rounded-md border px-3 py-2">
                    <div className="flex min-w-0 flex-col">
                      <span className="text-muted-foreground text-[11px]">Khoá nhập tay (Base32)</span>
                      <code className="truncate font-mono text-xs font-semibold">{thietLap.secret}</code>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={() => void saoChepSecret()}>
                      <Copy className="mr-1.5 size-3.5" />
                      Chép
                    </Button>
                  </div>

                  <form onSubmit={xuLyKichHoat} className="flex flex-col gap-3 border-t pt-4">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="kich-hoat-2fa">
                        Bước 2: Nhập mã 6 số đang hiển thị trên điện thoại
                      </Label>
                      <div className="flex flex-wrap items-center gap-3">
                        <Input
                          id="kich-hoat-2fa"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="000000"
                          className="w-40 font-mono text-base tracking-widest"
                          value={maXacNhan}
                          onChange={(e) =>
                            datMaXacNhan(e.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                          autoFocus
                        />
                        <Button
                          type="submit"
                          disabled={kqKichHoat.isLoading || maXacNhan.length !== 6}
                        >
                          {kqKichHoat.isLoading ? 'Đang kích hoạt…' : 'Xác nhận bật 2FA'}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => datThietLap(null)}
                        >
                          Huỷ
                        </Button>
                      </div>
                    </div>
                  </form>
                </div>
              )}
            </div>
          ),
        },
      ]}
      cotPhu={
        <div className="flex flex-col gap-3">
          <HangThongTin BieuTuong={KeyRound} nhan="Phương thức">
            TOTP (RFC 6238 · 30s)
          </HangThongTin>
          {trangThai.data?.enabledAt && (
            <HangThongTin BieuTuong={ShieldCheck} nhan="Kích hoạt lúc">
              {format(new Date(trangThai.data.enabledAt), 'dd/MM/yyyy HH:mm', { locale: vi })}
            </HangThongTin>
          )}
          <p className="text-muted-foreground text-xs leading-relaxed">
            Hỗ trợ Google Authenticator, Microsoft Authenticator, 1Password hoặc bất kỳ ứng dụng
            TOTP chuẩn nào.
          </p>
        </div>
      }
    />
  )
}
