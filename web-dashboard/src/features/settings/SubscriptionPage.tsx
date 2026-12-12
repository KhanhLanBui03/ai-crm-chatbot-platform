import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { CalendarClock, Check, CheckCircle2, Copy, CreditCard, QrCode, Receipt } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import {
  type DonThanhToan,
  useChiTietThanhToanQuery,
  useDanhSachGoiQuery,
  useDanhSachThanhToanQuery,
  useDoiGoiMutation,
  useGiaLapThanhToanMutation,
  useHanMucHienTaiQuery,
  useHuyDonThanhToanMutation,
  useTaoDonThanhToanMutation,
  useThueBaoHienTaiQuery,
} from '@/api/platform'
import { DetailPage, HangThongTin } from '@/components/layout/DetailPage'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { StatusChip } from '@/components/ui/status-chip'
import type { GoiDichVu, TrangThaiThueBao } from '@/types/schema'
import { cn } from '@/utils/cn'

const NHAN_TRANG_THAI: Record<
  TrangThaiThueBao,
  { nhan: string; sacThai: 'success' | 'warning' | 'destructive' | 'neutral' }
> = {
  TRIALING: { nhan: 'Đang dùng thử', sacThai: 'warning' },
  ACTIVE: { nhan: 'Đang hiệu lực', sacThai: 'success' },
  PAST_DUE: { nhan: 'Quá hạn thanh toán', sacThai: 'destructive' },
  EXPIRED: { nhan: 'Đã hết hạn', sacThai: 'destructive' },
  CANCELED: { nhan: 'Đã huỷ', sacThai: 'neutral' },
}

const NHAN_THANH_TOAN: Record<
  DonThanhToan['status'],
  { nhan: string; sacThai: 'success' | 'warning' | 'destructive' | 'neutral' }
> = {
  PENDING: { nhan: 'Chờ chuyển khoản', sacThai: 'warning' },
  PAID: { nhan: 'Đã thanh toán', sacThai: 'success' },
  EXPIRED: { nhan: 'Hết hạn', sacThai: 'neutral' },
  CANCELED: { nhan: 'Đã huỷ', sacThai: 'destructive' },
}

const tien = (v: number) => new Intl.NumberFormat('vi-VN').format(v) + ' ₫'
const so = (v: number) => new Intl.NumberFormat('vi-VN').format(v)
const ngay = (s: string) => format(new Date(s), 'dd/MM/yyyy', { locale: vi })
const ngayGio = (s: string) => format(new Date(s), 'dd/MM/yyyy HH:mm', { locale: vi })

/**
 * SCR012 + SCR013 — thuê bao hiện tại và bảng so sánh gói. Mẫu M2.
 *
 * Gộp hai màn vào hai tab của cùng một trang: người dùng vào đây để trả lời **một** câu hỏi —
 * "gói hiện tại có đủ không, có cần đổi không" — và câu trả lời cần cả hai nửa cạnh nhau. Tách
 * thành hai route là bắt họ bấm qua bấm lại để so sánh.
 */
export function SubscriptionPage() {
  const [tab, datTab] = useState('hien-tai')
  const [donDangMo, datDonDangMo] = useState<DonThanhToan | null>(null)
  const thueBao = useThueBaoHienTaiQuery()
  const goi = useDanhSachGoiQuery()
  const hanMuc = useHanMucHienTaiQuery()
  const lichSu = useDanhSachThanhToanQuery()
  const [doiGoi, ketQuaDoi] = useDoiGoiMutation()
  const [taoDon, ketQuaTaoDon] = useTaoDonThanhToanMutation()
  const [huyDon, ketQuaHuy] = useHuyDonThanhToanMutation()
  const [giaLap, ketQuaGiaLap] = useGiaLapThanhToanMutation()

  const chiTietPolling = useChiTietThanhToanQuery(donDangMo?.id ?? '', {
    skip: !donDangMo || donDangMo.status !== 'PENDING',
    pollingInterval: 3000,
  })

  const donHienTai =
    chiTietPolling.data && donDangMo && chiTietPolling.data.id === donDangMo.id
      ? chiTietPolling.data
      : donDangMo

  useEffect(() => {
    if (donDangMo?.status === 'PENDING' && chiTietPolling.data?.status === 'PAID') {
      datDonDangMo(chiTietPolling.data)
      void thueBao.refetch()
      void goi.refetch()
      void hanMuc.refetch()
      void lichSu.refetch()
      toast.success('Thanh toán thành công! Gói dịch vụ đã được kích hoạt.')
    }
  }, [chiTietPolling.data, donDangMo?.status, goi, hanMuc, lichSu, thueBao])

  const tb = thueBao.data
  const trangThai = tb ? NHAN_TRANG_THAI[tb.status] : null

  const chuyenGoi = async (g: GoiDichVu) => {
    const lenGoi = (g.sortOrder ?? 0) > (tb?.plan.sortOrder ?? 0)
    const canThanhToan =
      g.monthlyPriceVnd > 0 &&
      (lenGoi || tb?.status === 'TRIALING' || tb?.status === 'EXPIRED' || tb?.status === 'PAST_DUE')

    if (canThanhToan) {
      const don = await taoDon(g.code).unwrap()
      datDonDangMo(don)
      return
    }

    const kq = await doiGoi(g.code).unwrap()
    toast.success(
      lenGoi
        ? 'Đã nâng gói. Hạn mức mới có hiệu lực ngay.'
        : `Đã đặt lịch hạ gói từ ${ngay(kq.scheduledEffectiveAt ?? kq.periodEnd)}.`,
    )
  }

  const saoChep = async (nhan: string, giaTri: string) => {
    await navigator.clipboard.writeText(giaTri)
    toast.success(`Đã sao chép ${nhan}`)
  }

  const xuLyGiaLap = async () => {
    if (!donHienTai) return
    const kq = await giaLap(donHienTai.id).unwrap()
    datDonDangMo(kq)
    toast.success('Đã xác nhận thanh toán và kích hoạt gói dịch vụ.')
  }

  const xuLyHuyDon = async () => {
    if (!donHienTai) return
    await huyDon(donHienTai.id).unwrap()
    datDonDangMo(null)
    toast.info('Đã huỷ đơn thanh toán.')
  }

  return (
    <>
      <DetailPage
        quayLai={{ duongDan: '/cai-dat', nhan: 'Cài đặt' }}
        tieuDe={tb ? `Gói ${tb.plan.name}` : 'Thuê bao'}
        phuDe={tb ? `Chu kỳ ${ngay(tb.periodStart)} – ${ngay(tb.periodEnd)}` : undefined}
        chip={trangThai && <StatusChip sacThai={trangThai.sacThai}>{trangThai.nhan}</StatusChip>}
        dangTai={thueBao.isLoading || goi.isLoading}
        tab={[
          {
            khoa: 'hien-tai',
            nhan: 'Gói hiện tại',
            noiDung: (
              <div className="flex flex-col gap-5">
                {tb?.readOnlyMode && (
                  <Alert variant="destructive">
                    <AlertDescription>
                      Thuê bao đang ở chế độ chỉ đọc. Tác tử AI ngừng trả lời khách cho tới khi
                      thanh toán được xác nhận; tin nhắn đến vẫn được ghi lại đầy đủ.
                    </AlertDescription>
                  </Alert>
                )}

                {tb?.scheduledPlan && (
                  <Alert>
                    <CalendarClock />
                    <AlertDescription>
                      Đã đặt lịch chuyển sang gói <strong>{tb.scheduledPlan.name}</strong> từ{' '}
                      {ngay(tb.scheduledEffectiveAt ?? tb.periodEnd)}. Hạ gói giữa chu kỳ sẽ cắt mất
                      phần hạn mức đã trả tiền, nên nó chờ tới hết chu kỳ này.
                    </AlertDescription>
                  </Alert>
                )}

                {hanMuc.data && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <ODungTrenHanMuc
                      nhan="Hội thoại"
                      daDung={hanMuc.data.conversations.used}
                      hanMuc={hanMuc.data.conversations.quota}
                    />
                    <ODungTrenHanMuc
                      nhan="Token"
                      daDung={hanMuc.data.tokens.used}
                      hanMuc={hanMuc.data.tokens.quota}
                    />
                    <ODungTrenHanMuc
                      nhan="Người dùng"
                      daDung={hanMuc.data.users.used}
                      hanMuc={hanMuc.data.users.quota}
                    />
                    <ODungTrenHanMuc
                      nhan="Tài liệu"
                      daDung={hanMuc.data.documents.used}
                      hanMuc={hanMuc.data.documents.quota}
                    />
                  </div>
                )}
              </div>
            ),
          },
          {
            khoa: 'so-sanh',
            nhan: 'So sánh gói',
            soLuong: goi.data?.length,
            noiDung: (
              <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-4">
                {goi.data?.map((g) => (
                  <TheGoi
                    key={g.code}
                    goi={g}
                    hienTai={g.code === tb?.plan.code}
                    dangDoi={ketQuaDoi.isLoading || ketQuaTaoDon.isLoading}
                    onChon={() => void chuyenGoi(g)}
                  />
                ))}
              </div>
            ),
          },
          {
            khoa: 'lich-su',
            nhan: 'Lịch sử thanh toán',
            soLuong: lichSu.data?.length,
            noiDung: (
              <div className="flex flex-col gap-3">
                {!lichSu.data?.length ? (
                  <div className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">
                    Chưa có giao dịch thanh toán nào.
                  </div>
                ) : (
                  lichSu.data.map((don) => {
                    const st = NHAN_THANH_TOAN[don.status]
                    return (
                      <div
                        key={don.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5"
                      >
                        <div className="flex items-start gap-3">
                          <Receipt className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                          <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-semibold">{don.orderCode}</span>
                              <StatusChip sacThai={st.sacThai}>{st.nhan}</StatusChip>
                            </div>
                            <span className="text-muted-foreground text-xs">
                              Gói {don.planName} · Tạo lúc {ngayGio(don.createdAt)}
                              {don.paidAt ? ` · Thanh toán ${ngayGio(don.paidAt)}` : ''}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold tabular-nums">{tien(don.amountVnd)}</span>
                          {don.status === 'PENDING' && (
                            <Button size="sm" variant="outline" onClick={() => datDonDangMo(don)}>
                              <QrCode className="mr-1.5 size-3.5" />
                              Xem QR
                            </Button>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            ),
          },
        ]}
        tabHienTai={tab}
        onDoiTab={datTab}
        cotPhu={
          tb && (
            <div className="flex flex-col gap-3">
              <HangThongTin BieuTuong={CreditCard} nhan="Giá mỗi tháng">
                {tien(tb.plan.monthlyPriceVnd)}
              </HangThongTin>
              <HangThongTin BieuTuong={CalendarClock} nhan="Gia hạn tiếp theo">
                {ngay(tb.periodEnd)}
              </HangThongTin>
              {hanMuc.data?.costVnd !== undefined && (
                <HangThongTin nhan="Chi phí AI chu kỳ này">{tien(hanMuc.data.costVnd)}</HangThongTin>
              )}
              <p className="text-muted-foreground text-xs leading-relaxed">
                Chi phí AI tính theo token thực dùng, tách khỏi giá thuê bao. Nó thay đổi theo độ dài
                tài liệu được truy hồi, nên không phải một con số cố định hàng tháng.
              </p>
            </div>
          )
        }
      />

      <Dialog open={Boolean(donHienTai)} onOpenChange={(mo) => !mo && datDonDangMo(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {donHienTai?.status === 'PAID'
                ? 'Thanh toán thành công'
                : `Thanh toán gói ${donHienTai?.planName ?? ''}`}
            </DialogTitle>
            <DialogDescription>
              {donHienTai?.status === 'PAID'
                ? `Đơn ${donHienTai.orderCode} đã được xác nhận và kích hoạt hạn mức mới.`
                : 'Quét mã VietQR bằng ứng dụng ngân hàng. Hệ thống tự động cập nhật khi nhận được tiền.'}
            </DialogDescription>
          </DialogHeader>

          {donHienTai && (
            <div className="flex flex-col gap-4">
              {donHienTai.status === 'PAID' ? (
                <div className="flex flex-col items-center gap-2 rounded-lg border bg-emerald-50/60 p-6 text-center dark:bg-emerald-950/20">
                  <CheckCircle2 className="size-10 text-emerald-600" />
                  <p className="font-semibold">Đã thanh toán {tien(donHienTai.amountVnd)}</p>
                  <p className="text-muted-foreground text-xs">Mã đơn: {donHienTai.orderCode}</p>
                  <Button className="mt-2" onClick={() => datDonDangMo(null)}>
                    Đóng
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex justify-center rounded-lg border bg-white p-3">
                    <img
                      src={donHienTai.qrUrl}
                      alt={`VietQR ${donHienTai.orderCode}`}
                      className="h-60 w-60 object-contain"
                    />
                  </div>

                  <div className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
                    <DongSaoChep
                      nhan="Ngân hàng"
                      giaTri={donHienTai.bankCode}
                      onCopy={() => void saoChep('ngân hàng', donHienTai.bankCode)}
                    />
                    <DongSaoChep
                      nhan="Số tài khoản"
                      giaTri={donHienTai.accountNumber}
                      onCopy={() => void saoChep('số tài khoản', donHienTai.accountNumber)}
                    />
                    <DongSaoChep
                      nhan="Chủ tài khoản"
                      giaTri={donHienTai.accountName}
                      onCopy={() => void saoChep('chủ tài khoản', donHienTai.accountName)}
                    />
                    <DongSaoChep
                      nhan="Số tiền"
                      giaTri={tien(donHienTai.amountVnd)}
                      onCopy={() => void saoChep('số tiền', String(donHienTai.amountVnd))}
                    />
                    <DongSaoChep
                      nhan="Nội dung CK"
                      giaTri={donHienTai.transferContent}
                      mono
                      onCopy={() => void saoChep('nội dung chuyển khoản', donHienTai.transferContent)}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void xuLyHuyDon()}
                      disabled={ketQuaHuy.isLoading || ketQuaGiaLap.isLoading}
                    >
                      Huỷ đơn
                    </Button>
                    {donHienTai.devSimulateEnabled && (
                      <Button
                        size="sm"
                        onClick={() => void xuLyGiaLap()}
                        disabled={ketQuaGiaLap.isLoading || ketQuaHuy.isLoading}
                      >
                        Mô phỏng đã thanh toán (Dev)
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function DongSaoChep({
  nhan,
  giaTri,
  mono,
  onCopy,
}: {
  nhan: string
  giaTri: string
  mono?: boolean
  onCopy: () => void
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground text-xs">{nhan}</span>
      <button
        type="button"
        onClick={onCopy}
        className={cn(
          'hover:text-primary inline-flex items-center gap-1.5 text-right font-medium',
          mono && 'font-mono font-semibold',
        )}
      >
        <span>{giaTri}</span>
        <Copy className="text-muted-foreground size-3.5" />
      </button>
    </div>
  )
}

function ODungTrenHanMuc({
  nhan,
  daDung,
  hanMuc,
}: {
  nhan: string
  daDung: number
  hanMuc: number
}) {
  const phanTram = Math.min(Math.round((daDung / hanMuc) * 100), 100)
  const gan = phanTram >= 80
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-medium">{nhan}</span>
        <span
          className={cn('text-xs tabular-nums', gan ? 'text-destructive' : 'text-muted-foreground')}
        >
          {so(daDung)} / {so(hanMuc)}
        </span>
      </div>
      <Progress value={phanTram} className={gan ? '[&>div]:bg-destructive' : undefined} />
    </div>
  )
}

function TheGoi({
  goi,
  hienTai,
  dangDoi,
  onChon,
}: {
  goi: GoiDichVu
  hienTai: boolean
  dangDoi: boolean
  onChon: () => void
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-lg border p-4',
        hienTai && 'ring-primary ring-1',
      )}
    >
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center gap-2">
          <span className="font-medium">{goi.name}</span>
          {hienTai && <StatusChip sacThai="info">Đang dùng</StatusChip>}
        </div>
        <span className="text-lg font-semibold tabular-nums">
          {goi.monthlyPriceVnd === 0 ? 'Miễn phí' : tien(goi.monthlyPriceVnd)}
        </span>
      </div>

      <ul className="text-muted-foreground flex flex-col gap-1.5 text-[13px]">
        <DongGoi>{so(goi.conversationQuota)} hội thoại mỗi tháng</DongGoi>
        {goi.tokenQuota !== undefined && <DongGoi>{so(goi.tokenQuota)} token</DongGoi>}
        {goi.maxUsers !== undefined && <DongGoi>{goi.maxUsers} người dùng</DongGoi>}
        {goi.maxDocuments !== undefined && <DongGoi>{so(goi.maxDocuments)} tài liệu</DongGoi>}
      </ul>

      <span className="flex-1" />

      {hienTai ? (
        <Button variant="outline" size="sm" disabled>
          Gói hiện tại
        </Button>
      ) : (
        <Button variant="outline" size="sm" onClick={onChon} disabled={dangDoi}>
          Chọn gói này
        </Button>
      )}
    </div>
  )
}

function DongGoi({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-1.5">
      <Check className="text-chart-2 size-3.5 shrink-0" />
      {children}
    </li>
  )
}
