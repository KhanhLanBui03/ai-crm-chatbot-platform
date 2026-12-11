import { useState } from 'react'
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  Search,
  SearchX,
  Unlock,
  X,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'

import {
  useDanhSachDoanhNghiepAdminQuery,
  useKhoaDoanhNghiepMutation,
  useKichHoatDoanhNghiepMutation,
  useThongKeNenTangQuery,
} from '@/api/admin'
import type { DoanhNghiepAdmin } from '@/types/admin'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Pagination } from '@/components/ui/pagination'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusChip, type SacThai } from '@/components/ui/status-chip'
import { TenantDetailAdminDialog } from '@/features/admin/TenantDetailAdminDialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useTriHoan } from '@/hooks/useTriHoan'
import { cn } from '@/utils/cn'
import { chuCaiDau } from '@/utils/ten'

const TRANG_THAI_CHIP: Record<
  string,
  { label: string; sacThai: SacThai; icon: typeof CheckCircle2 }
> = {
  ACTIVE: { label: 'Hoạt động', sacThai: 'success', icon: CheckCircle2 },
  TRIAL: { label: 'Dùng thử', sacThai: 'info', icon: Clock },
  SUSPENDED: { label: 'Bị tạm dừng', sacThai: 'destructive', icon: XCircle },
  EXPIRED: { label: 'Hết hạn', sacThai: 'warning', icon: AlertTriangle },
  CANCELED: { label: 'Đã hủy', sacThai: 'neutral', icon: XCircle },
}

const CO_TRANG = 25

function dinhDangSo(so: number): string {
  return new Intl.NumberFormat('vi-VN').format(so)
}

function dinhDangNgay(iso: string): string {
  return new Date(iso).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

/** Trang quản lý danh sách doanh nghiệp — tóm tắt trạng thái, tìm kiếm, lọc, khóa/mở khóa. */
export function AdminTenantsPage() {
  const [tuKhoa, datTuKhoa] = useState('')
  const [trangThai, datTrangThai] = useState<string>('ALL')
  const [goiLoc, datGoiLoc] = useState<string>('ALL')
  const [soTrang, datSoTrang] = useState(0)
  const [dnKhoa, datDnKhoa] = useState<DoanhNghiepAdmin | null>(null)
  const [lyDoKhoa, datLyDoKhoa] = useState('')
  const [dnChiTietId, datDnChiTietId] = useState<string | null>(null)

  const tuKhoaTriHoan = useTriHoan(tuKhoa.trim())

  const { data: tk } = useThongKeNenTangQuery()
  const { data: trang, isLoading } = useDanhSachDoanhNghiepAdminQuery({
    page: soTrang,
    size: CO_TRANG,
    q: tuKhoaTriHoan || undefined,
    status: trangThai === 'ALL' ? undefined : trangThai,
    planCode: goiLoc === 'ALL' ? undefined : goiLoc,
  })

  const [khoaDN, { isLoading: dangKhoa }] = useKhoaDoanhNghiepMutation()
  const [moKhoaDN] = useKichHoatDoanhNghiepMutation()

  const coBoLoc = Boolean(tuKhoa.trim()) || trangThai !== 'ALL' || goiLoc !== 'ALL'

  function doiTuKhoa(giaTri: string) {
    datTuKhoa(giaTri)
    datSoTrang(0)
  }

  function doiTrangThai(giaTri: string) {
    datTrangThai(giaTri)
    datSoTrang(0)
  }

  function doiGoiLoc(giaTri: string) {
    datGoiLoc(giaTri)
    datSoTrang(0)
  }

  function xoaBoLoc() {
    datTuKhoa('')
    datTrangThai('ALL')
    datGoiLoc('ALL')
    datSoTrang(0)
  }

  async function xuLyKhoa() {
    if (!dnKhoa || !lyDoKhoa.trim()) return
    try {
      await khoaDN({ id: dnKhoa.id, reason: lyDoKhoa.trim() }).unwrap()
      toast.success(`Đã tạm dừng ${dnKhoa.companyName}`)
      datDnKhoa(null)
      datLyDoKhoa('')
    } catch {
      toast.error('Không thể khóa doanh nghiệp')
    }
  }

  async function xuLyMoKhoa(dn: DoanhNghiepAdmin) {
    try {
      await moKhoaDN({ id: dn.id }).unwrap()
      toast.success(`Đã kích hoạt lại ${dn.companyName}`)
    } catch {
      toast.error('Không thể mở khóa doanh nghiệp')
    }
  }

  const theTrangThai = [
    {
      key: 'ALL',
      nhan: 'Tổng doanh nghiệp',
      giaTri: tk?.tongDoanhNghiep ?? trang?.totalItems ?? 0,
      icon: Building2,
      iconClass: 'bg-muted text-muted-foreground',
      giaTriClass: 'text-foreground',
    },
    {
      key: 'ACTIVE',
      nhan: 'Hoạt động',
      giaTri: tk?.doanhNghiepHoatDong ?? 0,
      icon: CheckCircle2,
      iconClass: 'bg-emerald-500/12 text-emerald-500',
      giaTriClass: 'text-emerald-500',
    },
    {
      key: 'TRIAL',
      nhan: 'Dùng thử',
      giaTri: tk?.doanhNghiepDungThu ?? 0,
      icon: Clock,
      iconClass: 'bg-sky-500/12 text-sky-400',
      giaTriClass: 'text-sky-400',
    },
    {
      key: 'SUSPENDED',
      nhan: 'Bị tạm dừng',
      giaTri: tk?.doanhNghiepBiKhoa ?? 0,
      icon: XCircle,
      iconClass: 'bg-destructive/12 text-destructive',
      giaTriClass: 'text-destructive',
    },
  ]

  return (
    <div className="w-full p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Quản lý doanh nghiệp</h1>
          <p className="text-muted-foreground text-xs sm:text-sm mt-0.5">
            Danh sách toàn bộ doanh nghiệp đang sử dụng nền tảng
          </p>
        </div>
        <div className="flex items-center">
          <Badge variant="secondary" className="text-xs sm:text-sm tabular-nums px-3 py-1">
            {dinhDangSo(trang?.totalItems ?? tk?.tongDoanhNghiep ?? 0)} doanh nghiệp
          </Badge>
        </div>
      </div>

      {/* Dải tóm tắt trạng thái — bấm để lọc nhanh */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {theTrangThai.map((the) => {
          const dangChon = trangThai === the.key
          const TheIcon = the.icon
          return (
            <button
              key={the.key}
              type="button"
              onClick={() =>
                doiTrangThai(the.key === 'ALL' ? 'ALL' : dangChon ? 'ALL' : the.key)
              }
              className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
            >
              <Card
                className={cn(
                  'py-0 transition-colors cursor-pointer hover:bg-muted/35',
                  dangChon && 'ring-primary/60 bg-primary/5',
                )}
              >
                <CardContent className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground truncate">{the.nhan}</p>
                    <p className={cn('text-xl font-semibold tabular-nums mt-0.5', the.giaTriClass)}>
                      {dinhDangSo(the.giaTri)}
                    </p>
                  </div>
                  <div
                    className={cn(
                      'size-9 rounded-lg flex items-center justify-center shrink-0',
                      the.iconClass,
                    )}
                  >
                    <TheIcon className="size-4" />
                  </div>
                </CardContent>
              </Card>
            </button>
          )
        })}
      </div>

      {/* Bộ lọc */}
      <Card className="py-0">
        <CardContent className="p-3">
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                placeholder="Tìm theo tên công ty, email, slug..."
                className={cn('pl-9 w-full', tuKhoa && 'pr-8')}
                value={tuKhoa}
                onChange={(e) => doiTuKhoa(e.target.value)}
              />
              {tuKhoa && (
                <button
                  type="button"
                  onClick={() => doiTuKhoa('')}
                  aria-label="Xóa từ khóa"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <Select value={trangThai} onValueChange={doiTrangThai}>
                <SelectTrigger className="w-full sm:w-[190px]">
                  <SelectValue placeholder="Trạng thái" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
                  <SelectItem value="ACTIVE">Hoạt động</SelectItem>
                  <SelectItem value="TRIAL">Dùng thử</SelectItem>
                  <SelectItem value="SUSPENDED">Bị tạm dừng</SelectItem>
                  <SelectItem value="EXPIRED">Hết hạn</SelectItem>
                </SelectContent>
              </Select>

              <Select value={goiLoc} onValueChange={doiGoiLoc}>
                <SelectTrigger className="w-full sm:w-[170px]">
                  <SelectValue placeholder="Gói dịch vụ" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả gói</SelectItem>
                  <SelectItem value="TRIAL">Dùng thử</SelectItem>
                  <SelectItem value="STARTER">Khởi đầu</SelectItem>
                  <SelectItem value="GROWTH">Tăng trưởng</SelectItem>
                  <SelectItem value="PRO">Chuyên nghiệp</SelectItem>
                </SelectContent>
              </Select>

              {coBoLoc && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={xoaBoLoc}
                  className="gap-1.5 text-muted-foreground hover:text-foreground shrink-0"
                >
                  <X className="size-3.5" />
                  Xóa bộ lọc
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bảng doanh nghiệp */}
      <Card className="py-0 overflow-hidden">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-5 space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 rounded-md" />
              ))}
            </div>
          ) : (trang?.items.length ?? 0) === 0 ? (
            <EmptyState
              BieuTuong={coBoLoc ? SearchX : Building2}
              tieuDe={coBoLoc ? 'Không tìm thấy doanh nghiệp phù hợp' : 'Chưa có doanh nghiệp nào'}
              moTa={
                coBoLoc
                  ? 'Thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc trạng thái, gói dịch vụ.'
                  : 'Khi có doanh nghiệp đăng ký sử dụng nền tảng, danh sách sẽ hiển thị tại đây.'
              }
              thaoTac={coBoLoc ? { nhan: 'Xóa bộ lọc', onClick: xoaBoLoc } : undefined}
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/35 hover:bg-muted/35">
                    <TableHead className="h-11 pl-5 pr-4 min-w-[260px] text-xs font-medium text-muted-foreground">
                      Doanh nghiệp
                    </TableHead>
                    <TableHead className="h-11 px-4 min-w-[130px] text-xs font-medium text-muted-foreground">
                      Gói
                    </TableHead>
                    <TableHead className="h-11 px-4 min-w-[140px] text-xs font-medium text-muted-foreground">
                      Trạng thái
                    </TableHead>
                    <TableHead className="h-11 px-4 text-right text-xs font-medium text-muted-foreground whitespace-nowrap">
                      Người dùng
                    </TableHead>
                    <TableHead className="h-11 px-4 text-right text-xs font-medium text-muted-foreground whitespace-nowrap">
                      Hội thoại
                    </TableHead>
                    <TableHead className="h-11 px-4 text-right text-xs font-medium text-muted-foreground whitespace-nowrap">
                      Token AI
                    </TableHead>
                    <TableHead className="h-11 px-4 text-xs font-medium text-muted-foreground whitespace-nowrap">
                      Ngày tham gia
                    </TableHead>
                    <TableHead className="h-11 pl-4 pr-5 text-right text-xs font-medium text-muted-foreground whitespace-nowrap">
                      Thao tác
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trang?.items.map((dn) => {
                    const tt = TRANG_THAI_CHIP[dn.status] ?? TRANG_THAI_CHIP.ACTIVE
                    return (
                      <TableRow key={dn.id}>
                        <TableCell className="pl-5 pr-4 py-3.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="size-9 rounded-lg bg-primary/10 text-primary text-xs font-semibold flex items-center justify-center shrink-0">
                              {chuCaiDau(dn.companyName)}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-medium text-sm text-foreground truncate">
                                {dn.companyName}
                              </span>
                              <span className="text-xs text-muted-foreground truncate">
                                {dn.contactEmail}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-3.5">
                          <Badge
                            variant="outline"
                            className="bg-muted/40 font-normal text-xs whitespace-nowrap"
                          >
                            {dn.planName}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-4 py-3.5">
                          <StatusChip sacThai={tt.sacThai} BieuTuong={tt.icon}>
                            {tt.label}
                          </StatusChip>
                          {dn.suspendedReason && (
                            <p
                              className="text-xs text-destructive mt-1 max-w-[220px] truncate"
                              title={dn.suspendedReason}
                            >
                              {dn.suspendedReason}
                            </p>
                          )}
                        </TableCell>
                        <TableCell
                          className={cn(
                            'px-4 py-3.5 text-right tabular-nums text-sm',
                            dn.userCount > 0 ? 'font-medium text-foreground' : 'text-muted-foreground/70',
                          )}
                        >
                          {dinhDangSo(dn.userCount)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            'px-4 py-3.5 text-right tabular-nums text-sm',
                            dn.conversationCount > 0
                              ? 'font-medium text-foreground'
                              : 'text-muted-foreground/70',
                          )}
                        >
                          {dinhDangSo(dn.conversationCount)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            'px-4 py-3.5 text-right tabular-nums text-sm',
                            dn.tokenUsed > 0 ? 'font-medium text-foreground' : 'text-muted-foreground/70',
                          )}
                        >
                          {dinhDangSo(dn.tokenUsed)}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-muted-foreground text-sm tabular-nums whitespace-nowrap">
                          {dinhDangNgay(dn.createdAt)}
                        </TableCell>
                        <TableCell className="pl-4 pr-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs gap-1"
                              onClick={() => datDnChiTietId(dn.id)}
                            >
                              <Eye className="size-3.5" />
                              Chi tiết
                            </Button>
                            {dn.status === 'SUSPENDED' ? (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs gap-1.5 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10 dark:text-emerald-400"
                                onClick={() => xuLyMoKhoa(dn)}
                              >
                                <Unlock className="size-3.5" />
                                Mở khóa
                              </Button>
                            ) : dn.status === 'ACTIVE' || dn.status === 'TRIAL' ? (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10"
                                onClick={() => datDnKhoa(dn)}
                              >
                                <Lock className="size-3.5" />
                                Đình chỉ
                              </Button>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>

              {trang && trang.totalItems > 0 && (
                <Pagination
                  trang={soTrang}
                  tongSoTrang={trang.totalPages}
                  tongSoMuc={trang.totalItems}
                  coTrang={trang.size}
                  onDoiTrang={datSoTrang}
                />
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Dialog xác nhận khóa */}
      <Dialog
        open={!!dnKhoa}
        onOpenChange={(mo) => {
          if (!mo) {
            datDnKhoa(null)
            datLyDoKhoa('')
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="size-5 text-destructive" />
              Đình chỉ doanh nghiệp
            </DialogTitle>
            <DialogDescription>
              Bạn sắp tạm dừng <strong>{dnKhoa?.companyName}</strong>. Doanh nghiệp sẽ không thể
              truy cập hệ thống cho đến khi được mở khóa.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="lyDoKhoa">Lý do đình chỉ *</Label>
            <Textarea
              id="lyDoKhoa"
              placeholder="Nhập lý do đình chỉ (bắt buộc)..."
              value={lyDoKhoa}
              onChange={(e) => datLyDoKhoa(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                datDnKhoa(null)
                datLyDoKhoa('')
              }}
            >
              Huỷ
            </Button>
            <Button
              variant="destructive"
              onClick={xuLyKhoa}
              disabled={!lyDoKhoa.trim() || dangKhoa}
            >
              {dangKhoa ? 'Đang xử lý...' : 'Xác nhận đình chỉ'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TenantDetailAdminDialog
        tenantId={dnChiTietId}
        onClose={() => datDnChiTietId(null)}
      />
    </div>
  )
}
