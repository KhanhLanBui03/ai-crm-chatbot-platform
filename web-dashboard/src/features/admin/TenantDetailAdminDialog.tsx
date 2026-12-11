import { CalendarPlus, CreditCard, RefreshCw, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import {
  useChiTietDoanhNghiepAdminQuery,
  useDanhSachGoiAdminQuery,
  useDoiGoiDoanhNghiepAdminMutation,
  useGiaHanDungThuAdminMutation,
} from '@/api/admin'
import { laLoiTruyVan } from '@/api/baseQuery'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'

function dinhDangSo(so: number): string {
  return new Intl.NumberFormat('vi-VN').format(so)
}

function dinhDangVnd(so: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(so)} ₫`
}

function dinhDangNgay(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('vi-VN')
}

function ThanhHanMuc({
  nhan,
  daDung,
  toiDa,
}: {
  nhan: string
  daDung: number
  toiDa: number
}) {
  const pt = toiDa > 0 ? Math.min(100, Math.round((daDung / toiDa) * 100)) : 0
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{nhan}</span>
        <span className="tabular-nums font-medium">
          {dinhDangSo(daDung)} / {dinhDangSo(toiDa)} ({pt}%)
        </span>
      </div>
      <Progress value={pt} className="h-1.5" />
    </div>
  )
}

export function TenantDetailAdminDialog({
  tenantId,
  onClose,
}: {
  tenantId: string | null
  onClose: () => void
}) {
  const { data: ct, isLoading } = useChiTietDoanhNghiepAdminQuery(tenantId ?? '', {
    skip: !tenantId,
  })
  const { data: dsGoi } = useDanhSachGoiAdminQuery()
  const [giaHan, { isLoading: dangGiaHan }] = useGiaHanDungThuAdminMutation()
  const [doiGoi, { isLoading: dangDoiGoi }] = useDoiGoiDoanhNghiepAdminMutation()

  const [goiMoi, datGoiMoi] = useState('')
  const [soThang, datSoThang] = useState('1')

  useEffect(() => {
    if (ct?.planCode) {
      datGoiMoi(ct.planCode)
    }
  }, [ct?.planCode])

  async function xuLyGiaHan(days: number) {
    if (!tenantId) return
    try {
      await giaHan({ id: tenantId, days }).unwrap()
      toast.success(`Đã gia hạn thêm ${days} ngày.`)
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không gia hạn được.')
    }
  }

  async function xuLyDoiGoi() {
    if (!tenantId || !goiMoi) return
    try {
      await doiGoi({
        id: tenantId,
        planCode: goiMoi,
        months: Math.max(1, Number(soThang) || 1),
      }).unwrap()
      toast.success(`Đã chuyển sang gói ${goiMoi} (${soThang} tháng).`)
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không đổi được gói.')
    }
  }

  return (
    <Dialog open={Boolean(tenantId)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{ct?.companyName ?? 'Chi tiết doanh nghiệp'}</DialogTitle>
          <DialogDescription>
            {ct ? `${ct.contactEmail} · Slug: ${ct.slug}` : 'Đang tải thông tin doanh nghiệp...'}
          </DialogDescription>
        </DialogHeader>

        {isLoading || !ct ? (
          <div className="space-y-3 py-2">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <div className="space-y-5 text-sm">
            {/* Thuê bao & hạn dùng */}
            <div className="rounded-lg border p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-muted-foreground block">Gói hiện tại</span>
                  <div className="font-semibold flex items-center gap-2 mt-0.5">
                    {ct.planName}
                    <Badge variant="outline" className="font-mono text-xs">
                      {ct.planCode}
                    </Badge>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs text-muted-foreground block">Hết hạn chu kỳ</span>
                  <span className="font-medium tabular-nums">{dinhDangNgay(ct.periodEnd)}</span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 pt-1">
                <ThanhHanMuc nhan="Người dùng" daDung={ct.userCount} toiDa={ct.maxUsers} />
                <ThanhHanMuc
                  nhan="Hội thoại"
                  daDung={ct.conversationCount}
                  toiDa={ct.conversationQuota}
                />
                <ThanhHanMuc nhan="Token AI" daDung={ct.tokenUsed} toiDa={ct.aiTokenQuota} />
                <ThanhHanMuc nhan="Tài liệu" daDung={ct.documentCount} toiDa={ct.maxDocuments} />
              </div>
            </div>

            {/* Thao tác nhanh của Super Admin */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">
                  <CalendarPlus className="size-3.5" />
                  Gia hạn thời gian dùng
                </div>
                <div className="flex flex-wrap gap-2">
                  {[7, 14, 30].map((d) => (
                    <Button
                      key={d}
                      size="sm"
                      variant="outline"
                      disabled={dangGiaHan}
                      onClick={() => xuLyGiaHan(d)}
                    >
                      +{d} ngày
                    </Button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">
                  <RefreshCw className="size-3.5" />
                  Đổi / Nâng gói thủ công
                </div>
                <div className="flex items-center gap-2">
                  <Select value={goiMoi} onValueChange={datGoiMoi}>
                    <SelectTrigger className="h-8 text-xs flex-1">
                      <SelectValue placeholder="Chọn gói" />
                    </SelectTrigger>
                    <SelectContent>
                      {(dsGoi ?? []).map((g) => (
                        <SelectItem key={g.code} value={g.code}>
                          {g.name} ({g.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={soThang} onValueChange={datSoThang}>
                    <SelectTrigger className="h-8 text-xs w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 tháng</SelectItem>
                      <SelectItem value="3">3 tháng</SelectItem>
                      <SelectItem value="6">6 tháng</SelectItem>
                      <SelectItem value="12">12 tháng</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button size="sm" className="h-8 text-xs" disabled={dangDoiGoi} onClick={xuLyDoiGoi}>
                    Lưu
                  </Button>
                </div>
              </div>
            </div>

            {/* Thành viên */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">
                <Users className="size-3.5" />
                Thành viên ({ct.members.length})
              </div>
              <div className="rounded-lg border divide-y">
                {ct.members.length === 0 ? (
                  <p className="p-3 text-xs text-muted-foreground">Chưa có thành viên.</p>
                ) : (
                  ct.members.map((m) => (
                    <div key={m.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-medium">{m.fullName}</span>
                        <span className="text-muted-foreground ml-2">{m.email}</span>
                      </div>
                      <Badge variant={m.status === 'ACTIVE' ? 'secondary' : 'outline'}>
                        {m.status}
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Giao dịch gần đây */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">
                <CreditCard className="size-3.5" />
                Giao dịch gần đây ({ct.recentTransactions.length})
              </div>
              <div className="rounded-lg border divide-y">
                {ct.recentTransactions.length === 0 ? (
                  <p className="p-3 text-xs text-muted-foreground">Chưa có giao dịch thanh toán.</p>
                ) : (
                  ct.recentTransactions.map((tx) => (
                    <div key={tx.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-mono font-medium">{tx.orderCode}</span>
                        <span className="text-muted-foreground ml-2">Gói {tx.planCode}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-medium">{dinhDangVnd(tx.amountVnd)}</span>
                        <Badge variant="outline">{tx.status}</Badge>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
