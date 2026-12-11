import { format } from 'date-fns'
import { LifeBuoy, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import {
  useCapNhatPhieuHoTroMutation,
  useDanhSachDonHangQuery,
  useDanhSachPhieuHoTroQuery,
  useTaoPhieuHoTroMutation,
  type LoaiPhieu,
  type PhieuHoTro,
  type TrangThaiPhieu,
  type UuTienPhieu,
} from '@/api/afterSales'
import { laLoiTruyVan } from '@/api/baseQuery'
import { useNguoiNhanHoiThoaiQuery } from '@/api/conversations'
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

const NHAN_LOAI: Record<LoaiPhieu, string> = {
  AFTER_SALES: 'CSKH sau bán',
  WARRANTY: 'Bảo hành',
  RETURN: 'Đổi / Trả',
  COMPLAINT: 'Khiếu nại',
  OTHER: 'Khác',
}

const NHAN_TRANG_THAI: Record<TrangThaiPhieu, string> = {
  OPEN: 'Mới mở',
  IN_PROGRESS: 'Đang xử lý',
  RESOLVED: 'Đã giải quyết',
  CLOSED: 'Đã đóng',
}

export function TicketsPage() {
  const [tuKhoa, datTuKhoa] = useState('')
  const [trangThai, datTrangThai] = useState<'ALL' | TrangThaiPhieu>('ALL')
  const [trang, datTrang] = useState(0)
  const [moTao, datMoTao] = useState(false)

  const [orderId, datOrderId] = useState('')
  const [loai, datLoai] = useState<LoaiPhieu>('WARRANTY')
  const [uuTien, datUuTien] = useState<UuTienPhieu>('NORMAL')
  const [tieuDe, datTieuDe] = useState('')
  const [moTa, datMoTa] = useState('')

  const { data, isLoading } = useDanhSachPhieuHoTroQuery({
    trang,
    trangThai: trangThai === 'ALL' ? undefined : trangThai,
    tuKhoa: tuKhoa.trim() || undefined,
  })
  const { data: dsDon } = useDanhSachDonHangQuery({ trang: 0 })
  const { data: dsNhanVien = [] } = useNguoiNhanHoiThoaiQuery()
  const [taoPhieu, { isLoading: dangTao }] = useTaoPhieuHoTroMutation()
  const [capNhat] = useCapNhatPhieuHoTroMutation()

  async function doiTrangThai(t: PhieuHoTro, next: TrangThaiPhieu) {
    try {
      await capNhat({ id: t.id, status: next }).unwrap()
      toast.success(`Đã chuyển phiếu ${t.ticketCode} sang "${NHAN_TRANG_THAI[next]}".`)
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không cập nhật được phiếu.')
    }
  }

  async function giaoPhieu(t: PhieuHoTro, userId: string) {
    try {
      await capNhat({ id: t.id, assigneeUserId: userId }).unwrap()
      toast.success(`Đã giao phiếu ${t.ticketCode}.`)
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không giao được phiếu.')
    }
  }

  async function guiTao(e: React.FormEvent) {
    e.preventDefault()
    if (!orderId || !tieuDe.trim()) return
    try {
      await taoPhieu({
        orderId,
        ticketType: loai,
        priority: uuTien,
        subject: tieuDe.trim(),
        description: moTa.trim() || null,
      }).unwrap()
      toast.success('Đã tạo phiếu hỗ trợ mới.')
      datMoTao(false)
      datTieuDe('')
      datMoTa('')
      datOrderId('')
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không tạo được phiếu.')
    }
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <LifeBuoy className="size-6" />
            Hỗ trợ & Bảo hành sau bán
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Tự động tạo phiếu CSKH khi chốt đơn Thắng, hoặc mở phiếu bảo hành / đổi trả gắn theo đơn hàng
          </p>
        </div>
        <Button size="sm" onClick={() => datMoTao(true)}>
          <Plus className="size-4 mr-1.5" />
          Tạo phiếu hỗ trợ
        </Button>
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
              placeholder="Tìm mã phiếu, tiêu đề, khách..."
              className="pl-8 h-9"
            />
          </div>
          <Select
            value={trangThai}
            onValueChange={(v) => {
              datTrangThai(v as 'ALL' | TrangThaiPhieu)
              datTrang(0)
            }}
          >
            <SelectTrigger className="w-full sm:w-48 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
              <SelectItem value="OPEN">Mới mở</SelectItem>
              <SelectItem value="IN_PROGRESS">Đang xử lý</SelectItem>
              <SelectItem value="RESOLVED">Đã giải quyết</SelectItem>
              <SelectItem value="CLOSED">Đã đóng</SelectItem>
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
                    <TableHead>Mã phiếu</TableHead>
                    <TableHead>Tiêu đề</TableHead>
                    <TableHead>Loại</TableHead>
                    <TableHead>Khách / Đơn</TableHead>
                    <TableHead>Phụ trách</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Hạn xử lý</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!data || data.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-sm text-muted-foreground">
                        Chưa có phiếu hỗ trợ nào.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.items.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-mono text-xs font-medium">
                          <div>{t.ticketCode}</div>
                          {t.source === 'AUTO' && (
                            <Badge variant="outline" className="text-[10px] mt-0.5">
                              Tự động
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-sm font-medium max-w-[260px]">
                          <div className="truncate">{t.subject}</div>
                          {t.description && (
                            <div className="text-xs text-muted-foreground truncate">{t.description}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="text-xs">
                            {NHAN_LOAI[t.ticketType]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-medium text-sm">{t.contactName}</div>
                          {t.orderCode && <div className="font-mono text-muted-foreground">{t.orderCode}</div>}
                        </TableCell>
                        <TableCell>
                          <Select
                            value={t.assigneeUserId ?? ''}
                            onValueChange={(uid) => giaoPhieu(t, uid)}
                          >
                            <SelectTrigger className="h-7 w-36 text-xs">
                              <SelectValue placeholder="Chưa giao" />
                            </SelectTrigger>
                            <SelectContent>
                              {dsNhanVien.map((nv) => (
                                <SelectItem key={nv.userId} value={nv.userId}>
                                  {nv.fullName}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={t.status}
                            onValueChange={(st) => doiTrangThai(t, st as TrangThaiPhieu)}
                          >
                            <SelectTrigger className="h-7 w-32 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="OPEN">Mới mở</SelectItem>
                              <SelectItem value="IN_PROGRESS">Đang xử lý</SelectItem>
                              <SelectItem value="RESOLVED">Đã giải quyết</SelectItem>
                              <SelectItem value="CLOSED">Đã đóng</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                          {t.dueAt ? format(new Date(t.dueAt), 'dd/MM/yyyy') : '—'}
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

      <Dialog open={moTao} onOpenChange={datMoTao}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tạo phiếu hỗ trợ / bảo hành</DialogTitle>
            <DialogDescription>Chọn đơn hàng cần hỗ trợ sau bán.</DialogDescription>
          </DialogHeader>
          <form onSubmit={guiTao} className="space-y-3">
            <Select value={orderId} onValueChange={datOrderId}>
              <SelectTrigger className="h-9">
                <SelectValue placeholder="Chọn đơn hàng *" />
              </SelectTrigger>
              <SelectContent>
                {(dsDon?.items ?? []).map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.orderCode} — {o.contactName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="grid grid-cols-2 gap-2">
              <Select value={loai} onValueChange={(v) => datLoai(v as LoaiPhieu)}>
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
              <Select value={uuTien} onValueChange={(v) => datUuTien(v as UuTienPhieu)}>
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
              placeholder="Tiêu đề phiếu *"
              value={tieuDe}
              onChange={(e) => datTieuDe(e.target.value)}
              required
            />
            <Textarea
              placeholder="Mô tả yêu cầu..."
              rows={3}
              value={moTa}
              onChange={(e) => datMoTa(e.target.value)}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => datMoTao(false)}>
                Huỷ
              </Button>
              <Button type="submit" disabled={!orderId || dangTao}>
                {dangTao ? 'Đang tạo…' : 'Tạo phiếu'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
