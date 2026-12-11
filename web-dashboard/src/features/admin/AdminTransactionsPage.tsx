import { CheckCircle2, Clock, CreditCard, Search, XCircle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import {
  useDanhSachGiaoDichAdminQuery,
  useHuyGiaoDichAdminMutation,
  useXacNhanGiaoDichAdminMutation,
} from '@/api/admin'
import { laLoiTruyVan } from '@/api/baseQuery'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import type { GiaoDichThanhToanAdmin } from '@/types/admin'

function dinhDangVnd(so: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(so)} ₫`
}

function dinhDangNgay(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function HuyHieuTrangThai({ status }: { status: GiaoDichThanhToanAdmin['status'] }) {
  switch (status) {
    case 'PAID':
      return <Badge className="bg-emerald-600 hover:bg-emerald-600">Đã thanh toán</Badge>
    case 'PENDING':
      return <Badge variant="secondary">Chờ thanh toán</Badge>
    case 'EXPIRED':
      return <Badge variant="outline">Hết hạn</Badge>
    case 'CANCELED':
      return <Badge variant="destructive">Đã huỷ</Badge>
  }
}

export function AdminTransactionsPage() {
  const [q, datQ] = useState('')
  const [status, datStatus] = useState('ALL')
  const [page, datPage] = useState(0)

  const { data, isLoading, error } = useDanhSachGiaoDichAdminQuery({
    q: q.trim() || undefined,
    status: status === 'ALL' ? undefined : status,
    page,
    size: 25,
  })
  const [xacNhan, { isLoading: dangXacNhan }] = useXacNhanGiaoDichAdminMutation()
  const [huy, { isLoading: dangHuy }] = useHuyGiaoDichAdminMutation()

  async function xuLyXacNhan(tx: GiaoDichThanhToanAdmin) {
    try {
      await xacNhan({ id: tx.id, note: 'Đối soát thủ công' }).unwrap()
      toast.success(`Đã xác nhận đơn ${tx.orderCode} và kích hoạt gói ${tx.planCode}.`)
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không xác nhận được giao dịch.')
    }
  }

  async function xuLyHuy(tx: GiaoDichThanhToanAdmin) {
    try {
      await huy({ id: tx.id }).unwrap()
      toast.success(`Đã huỷ giao dịch ${tx.orderCode}.`)
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không huỷ được giao dịch.')
    }
  }

  if (error) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertDescription>
            {laLoiTruyVan(error)
              ? error.message
              : 'Không tải được danh sách giao dịch từ máy chủ.'}
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  if (isLoading || !data) {
    return (
      <div className="p-6 space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Thanh toán & Đối soát</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Theo dõi giao dịch VietQR / SePay của các doanh nghiệp và xác nhận thủ công khi cần
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center gap-3 pb-2">
            <div className="flex size-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <CreditCard className="size-5" />
            </div>
            <div>
              <CardDescription className="text-xs">Tổng tiền đã thu</CardDescription>
              <CardTitle className="text-xl tabular-nums">{dinhDangVnd(data.tongDaThuVnd)}</CardTitle>
            </div>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 pb-2">
            <div className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <CheckCircle2 className="size-5" />
            </div>
            <div>
              <CardDescription className="text-xs">Giao dịch thành công</CardDescription>
              <CardTitle className="text-xl tabular-nums">{data.soGiaoDichThanhCong}</CardTitle>
            </div>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 pb-2">
            <div className="flex size-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
              <Clock className="size-5" />
            </div>
            <div>
              <CardDescription className="text-xs">Đang chờ đối soát</CardDescription>
              <CardTitle className="text-xl tabular-nums">{data.soGiaoDichCho}</CardTitle>
            </div>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-72">
            <Search className="size-4 text-muted-foreground absolute left-2.5 top-2.5" />
            <Input
              value={q}
              onChange={(e) => {
                datQ(e.target.value)
                datPage(0)
              }}
              placeholder="Tìm mã đơn, doanh nghiệp, gói..."
              className="pl-8 h-9"
            />
          </div>
          <Select
            value={status}
            onValueChange={(v) => {
              datStatus(v)
              datPage(0)
            }}
          >
            <SelectTrigger className="w-full sm:w-48 h-9">
              <SelectValue placeholder="Trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
              <SelectItem value="PENDING">Chờ thanh toán</SelectItem>
              <SelectItem value="PAID">Đã thanh toán</SelectItem>
              <SelectItem value="EXPIRED">Hết hạn</SelectItem>
              <SelectItem value="CANCELED">Đã huỷ</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã đơn</TableHead>
                <TableHead>Doanh nghiệp</TableHead>
                <TableHead>Gói</TableHead>
                <TableHead className="text-right">Số tiền</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Tạo lúc</TableHead>
                <TableHead>Thanh toán</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.trang.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground text-sm">
                    Chưa có giao dịch nào phù hợp.
                  </TableCell>
                </TableRow>
              ) : (
                data.trang.items.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="font-mono text-xs font-medium">{tx.orderCode}</TableCell>
                    <TableCell className="text-sm font-medium">{tx.tenantName}</TableCell>
                    <TableCell className="text-xs font-mono">{tx.planCode}</TableCell>
                    <TableCell className="text-right tabular-nums text-sm">
                      {dinhDangVnd(tx.amountVnd)}
                    </TableCell>
                    <TableCell>
                      <HuyHieuTrangThai status={tx.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{dinhDangNgay(tx.createdAt)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{dinhDangNgay(tx.paidAt)}</TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {(tx.status === 'PENDING' || tx.status === 'EXPIRED') && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            disabled={dangXacNhan}
                            onClick={() => xuLyXacNhan(tx)}
                          >
                            <CheckCircle2 className="size-3.5 mr-1 text-emerald-600" />
                            Xác nhận
                          </Button>
                        )}
                        {tx.status === 'PENDING' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs text-destructive"
                            disabled={dangHuy}
                            onClick={() => xuLyHuy(tx)}
                          >
                            <XCircle className="size-3.5 mr-1" />
                            Huỷ
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {data.trang.totalItems > 0 && (
            <div className="border-t px-4 py-2">
              <Pagination
                trang={data.trang.page}
                tongSoTrang={data.trang.totalPages}
                tongSoMuc={data.trang.totalItems}
                coTrang={data.trang.size}
                onDoiTrang={datPage}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
