import { format } from 'date-fns'
import { Eye, Mail, MailCheck, PackageCheck, Printer, Search, TicketPlus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import {
  useCapNhatDonHangMutation,
  useChiTietDonHangQuery,
  useDanhSachDonHangQuery,
  useGuiEmailDonHangMutation,
  useTaoPhieuHoTroMutation,
  type LoaiPhieu,
  type TrangThaiDon,
  type UuTienPhieu,
} from '@/api/afterSales'
import { laLoiTruyVan } from '@/api/baseQuery'
import { useAppSelector } from '@/app/store/hooks'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { tien } from '@/features/leads/nhan'
import { inPhieuPdf } from '@/utils/inPhieu'

const NHAN_TRANG_THAI: Record<TrangThaiDon, string> = {
  NEW: 'Mới tạo',
  PROCESSING: 'Đang xử lý',
  DELIVERED: 'Đã giao',
  COMPLETED: 'Hoàn tất',
  CANCELED: 'Đã huỷ',
}

const BUOC_TIEP: Record<TrangThaiDon, TrangThaiDon[]> = {
  NEW: ['PROCESSING', 'CANCELED'],
  PROCESSING: ['DELIVERED', 'CANCELED'],
  DELIVERED: ['COMPLETED'],
  COMPLETED: [],
  CANCELED: [],
}

function HuyHieuDon({ status }: { status: TrangThaiDon }) {
  if (status === 'COMPLETED') {
    return <Badge className="bg-emerald-600 hover:bg-emerald-600">Hoàn tất</Badge>
  }
  if (status === 'CANCELED') {
    return <Badge variant="destructive">Đã huỷ</Badge>
  }
  if (status === 'DELIVERED') {
    return <Badge variant="default">Đã giao</Badge>
  }
  return <Badge variant="secondary">{NHAN_TRANG_THAI[status]}</Badge>
}

export function OrdersPage() {
  const dieuHuong = useNavigate()
  const tenDoanhNghiep = useAppSelector((s) => s.auth.nguoiDung?.tenantName ?? 'Doanh nghiệp')
  const [tuKhoa, datTuKhoa] = useState('')
  const [trangThai, datTrangThai] = useState<'ALL' | TrangThaiDon>('ALL')
  const [trang, datTrang] = useState(0)
  const [donDangXemId, datDonDangXemId] = useState<string | null>(null)
  const [moTaoPhieu, datMoTaoPhieu] = useState(false)

  const [loaiPhieu, datLoaiPhieu] = useState<LoaiPhieu>('WARRANTY')
  const [tieuDePhieu, datTieuDePhieu] = useState('')
  const [moTaPhieu, datMoTaPhieu] = useState('')
  const [uuTienPhieu, datUuTienPhieu] = useState<UuTienPhieu>('NORMAL')

  const { data, isLoading } = useDanhSachDonHangQuery({
    trang,
    trangThai: trangThai === 'ALL' ? undefined : trangThai,
    tuKhoa: tuKhoa.trim() || undefined,
  })
  const { data: chiTiet, isLoading: dangTaiChiTiet } = useChiTietDonHangQuery(donDangXemId ?? '', {
    skip: !donDangXemId,
  })
  const [capNhatDon, { isLoading: dangCapNhat }] = useCapNhatDonHangMutation()
  const [guiEmail, { isLoading: dangGuiEmail }] = useGuiEmailDonHangMutation()
  const [taoPhieu, { isLoading: dangTaoPhieu }] = useTaoPhieuHoTroMutation()

  async function doiTrangThai(next: TrangThaiDon) {
    if (!donDangXemId) return
    try {
      await capNhatDon({ id: donDangXemId, status: next }).unwrap()
      toast.success(`Đã chuyển đơn sang "${NHAN_TRANG_THAI[next]}".`)
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không cập nhật được đơn hàng.')
    }
  }

  async function xuLyGuiEmail() {
    if (!donDangXemId) return
    try {
      const res = await guiEmail(donDangXemId).unwrap()
      toast.success(`Đã gửi email xác nhận đơn ${res.orderCode} tới ${res.sentTo}.`)
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không gửi được email xác nhận đơn.')
    }
  }

  async function guiTaoPhieu(e: React.FormEvent) {
    e.preventDefault()
    if (!chiTiet || !tieuDePhieu.trim()) return
    try {
      await taoPhieu({
        orderId: chiTiet.order.id,
        ticketType: loaiPhieu,
        subject: tieuDePhieu.trim(),
        description: moTaPhieu.trim() || null,
        priority: uuTienPhieu,
      }).unwrap()
      toast.success('Đã tạo phiếu hỗ trợ gắn với đơn hàng.')
      datMoTaoPhieu(false)
      datTieuDePhieu('')
      datMoTaPhieu('')
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không tạo được phiếu hỗ trợ.')
    }
  }

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <PackageCheck className="size-6" />
          Đơn hàng sau chốt
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Tự động sinh khi Deal chuyển sang &quot;Thắng&quot;, lưu giữ nguyên hạng mục sản phẩm và gắn với phiếu chăm sóc sau bán
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-72">
            <Search className="size-4 text-muted-foreground absolute left-2.5 top-2.5" />
            <Input
              value={tuKhoa}
              onChange={(e) => {
                datTuKhoa(e.target.value)
                datTrang(0)
              }}
              placeholder="Tìm mã đơn, tiêu đề, khách hàng..."
              className="pl-8 h-9"
            />
          </div>
          <Select
            value={trangThai}
            onValueChange={(v) => {
              datTrangThai(v as 'ALL' | TrangThaiDon)
              datTrang(0)
            }}
          >
            <SelectTrigger className="w-full sm:w-48 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
              <SelectItem value="NEW">Mới tạo</SelectItem>
              <SelectItem value="PROCESSING">Đang xử lý</SelectItem>
              <SelectItem value="DELIVERED">Đã giao</SelectItem>
              <SelectItem value="COMPLETED">Hoàn tất</SelectItem>
              <SelectItem value="CANCELED">Đã huỷ</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã đơn</TableHead>
                    <TableHead>Tên đơn hàng</TableHead>
                    <TableHead>Khách hàng</TableHead>
                    <TableHead className="text-right">Tổng tiền</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Ngày tạo</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!data || data.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-sm text-muted-foreground">
                        Chưa có đơn hàng nào. Khi Deal chuyển sang &quot;Thắng&quot;, đơn hàng sẽ tự động xuất hiện ở đây.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.items.map((o) => (
                      <TableRow key={o.id}>
                        <TableCell className="font-mono text-xs font-medium">{o.orderCode}</TableCell>
                        <TableCell className="text-sm font-medium">{o.title}</TableCell>
                        <TableCell className="text-sm">{o.contactName}</TableCell>
                        <TableCell className="text-right tabular-nums text-sm font-medium">
                          {tien(o.totalVnd)}
                        </TableCell>
                        <TableCell>
                          <HuyHieuDon status={o.status} />
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                          {format(new Date(o.createdAt), 'dd/MM/yyyy HH:mm')}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 text-xs gap-1"
                            onClick={() => datDonDangXemId(o.id)}
                          >
                            <Eye className="size-3.5" />
                            Chi tiết
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              {data && data.totalItems > 0 && (
                <Pagination
                  trang={trang}
                  tongSoTrang={data.totalPages}
                  tongSoMuc={data.totalItems}
                  coTrang={data.size}
                  onDoiTrang={datTrang}
                />
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Dialog Chi tiết đơn hàng */}
      <Dialog open={Boolean(donDangXemId)} onOpenChange={(o) => !o && datDonDangXemId(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span>Đơn {chiTiet?.order.orderCode}</span>
              {chiTiet && <HuyHieuDon status={chiTiet.order.status} />}
            </DialogTitle>
            <DialogDescription>
              {chiTiet ? `${chiTiet.order.title} · Khách hàng: ${chiTiet.order.contactName}` : 'Đang tải...'}
            </DialogDescription>
          </DialogHeader>

          {dangTaiChiTiet || !chiTiet ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 bg-muted/20">
                <div>
                  <span className="text-xs text-muted-foreground block">Tổng giá trị đơn</span>
                  <span className="text-lg font-bold tabular-nums">{tien(chiTiet.order.totalVnd)}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      inPhieuPdf({
                        loai: 'DON_HANG',
                        maPhieu: chiTiet.order.orderCode,
                        tenDoanhNghiep,
                        tenKhachHang: chiTiet.order.contactName,
                        ngayTao: format(new Date(chiTiet.order.createdAt), 'dd/MM/yyyy HH:mm'),
                        trangThai: NHAN_TRANG_THAI[chiTiet.order.status],
                        ghiChu: chiTiet.order.note,
                        tongTienVnd: chiTiet.order.totalVnd,
                        hangMuc: chiTiet.items,
                      })
                    }
                  >
                    <Printer className="size-3.5 mr-1.5" />
                    In / Lưu PDF
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={dangGuiEmail}
                    onClick={xuLyGuiEmail}
                  >
                    {chiTiet.order.confirmationEmailSentAt ? (
                      <MailCheck className="size-3.5 mr-1.5 text-success" />
                    ) : (
                      <Mail className="size-3.5 mr-1.5" />
                    )}
                    {dangGuiEmail
                      ? 'Đang gửi…'
                      : chiTiet.order.confirmationEmailSentAt
                        ? 'Gửi lại email'
                        : 'Gửi email xác nhận'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => dieuHuong(`/ban-hang/pheu/${chiTiet.order.dealId}`)}
                  >
                    Xem Deal gốc
                  </Button>
                  {BUOC_TIEP[chiTiet.order.status].map((next) => (
                    <Button
                      key={next}
                      size="sm"
                      variant={next === 'CANCELED' ? 'destructive' : 'default'}
                      disabled={dangCapNhat}
                      onClick={() => doiTrangThai(next)}
                    >
                      Chuyển → {NHAN_TRANG_THAI[next]}
                    </Button>
                  ))}
                </div>
              </div>

              {chiTiet.order.confirmationEmailSentAt && (
                <div className="flex items-center gap-1.5 text-[13px] text-success">
                  <MailCheck className="size-3.5" />
                  <span>
                    Đã gửi email xác nhận cho khách lúc{' '}
                    {format(new Date(chiTiet.order.confirmationEmailSentAt), 'HH:mm dd/MM/yyyy')}
                  </span>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Hạng mục sản phẩm ({chiTiet.items.length})
                </div>
                <div className="rounded-lg border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sản phẩm</TableHead>
                        <TableHead className="text-right">SL</TableHead>
                        <TableHead className="text-right">Đơn giá</TableHead>
                        <TableHead className="text-right">Thành tiền</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {chiTiet.items.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center py-4 text-xs text-muted-foreground">
                            Đơn chốt theo tổng giá trị Deal (không có dòng hạng mục lẻ).
                          </TableCell>
                        </TableRow>
                      ) : (
                        chiTiet.items.map((it) => (
                          <TableRow key={it.id}>
                            <TableCell>{it.productName}</TableCell>
                            <TableCell className="text-right tabular-nums">{it.quantity}</TableCell>
                            <TableCell className="text-right tabular-nums">{tien(it.unitPriceVnd)}</TableCell>
                            <TableCell className="text-right tabular-nums font-medium">
                              {tien(it.lineTotalVnd)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Phiếu bảo hành / CSKH sau bán ({chiTiet.tickets.length})
                  </span>
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => datMoTaoPhieu(true)}>
                    <TicketPlus className="size-3.5 mr-1" />
                    Mở phiếu mới
                  </Button>
                </div>
                <div className="rounded-lg border divide-y">
                  {chiTiet.tickets.map((t) => (
                    <div key={t.id} className="p-2.5 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-mono font-medium mr-2">{t.ticketCode}</span>
                        <span className="font-medium">{t.subject}</span>
                      </div>
                      <Badge variant="outline">{t.status}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog mở phiếu bảo hành / hỗ trợ nhanh từ đơn */}
      <Dialog open={moTaoPhieu} onOpenChange={datMoTaoPhieu}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mở phiếu hỗ trợ / bảo hành</DialogTitle>
            <DialogDescription>Gắn với đơn {chiTiet?.order.orderCode}</DialogDescription>
          </DialogHeader>
          <form onSubmit={guiTaoPhieu} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Select value={loaiPhieu} onValueChange={(v) => datLoaiPhieu(v as LoaiPhieu)}>
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="WARRANTY">Bảo hành</SelectItem>
                  <SelectItem value="AFTER_SALES">CSKH sau bán</SelectItem>
                  <SelectItem value="RETURN">Đổi / Trả hàng</SelectItem>
                  <SelectItem value="COMPLAINT">Khiếu nại</SelectItem>
                  <SelectItem value="OTHER">Khác</SelectItem>
                </SelectContent>
              </Select>
              <Select value={uuTienPhieu} onValueChange={(v) => datUuTienPhieu(v as UuTienPhieu)}>
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">Ưu tiên thấp</SelectItem>
                  <SelectItem value="NORMAL">Bình thường</SelectItem>
                  <SelectItem value="HIGH">Khẩn / Cao</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Input
              placeholder="Tiêu đề phiếu (ví dụ: Bảo hành sản phẩm lỗi) *"
              value={tieuDePhieu}
              onChange={(e) => datTieuDePhieu(e.target.value)}
              required
            />
            <Textarea
              placeholder="Mô tả chi tiết tình trạng..."
              rows={3}
              value={moTaPhieu}
              onChange={(e) => datMoTaPhieu(e.target.value)}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => datMoTaoPhieu(false)}>
                Huỷ
              </Button>
              <Button type="submit" disabled={dangTaoPhieu}>
                {dangTaoPhieu ? 'Đang tạo…' : 'Tạo phiếu'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
