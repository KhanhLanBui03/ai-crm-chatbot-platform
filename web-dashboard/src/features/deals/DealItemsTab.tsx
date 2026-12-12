import { PackagePlus, Printer, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { laLoiTruyVan } from '@/api/baseQuery'
import { useDanhSachDanhMucQuery } from '@/api/catalog'
import { useAppSelector } from '@/app/store/hooks'
import {
  useDanhSachSanPhamDealQuery,
  useThemSanPhamDealMutation,
  useXoaSanPhamDealMutation,
} from '@/api/sales'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { tien } from '@/features/leads/nhan'
import { inPhieuPdf } from '@/utils/inPhieu'

export function DealItemsTab({
  dealId,
  duocSua,
}: {
  dealId: string
  duocSua: boolean
}) {
  const tenDoanhNghiep = useAppSelector((s) => s.auth.nguoiDung?.tenantName ?? 'Doanh nghiệp')
  const { data: items = [], isLoading } = useDanhSachSanPhamDealQuery(dealId)
  const { data: danhMuc } = useDanhSachDanhMucQuery({ status: 'ACTIVE', size: 200 })
  const [them, { isLoading: dangThem }] = useThemSanPhamDealMutation()
  const [xoa, { isLoading: dangXoa }] = useXoaSanPhamDealMutation()

  const dsDanhMuc = danhMuc?.items ?? []
  const [nhapTuDo, datNhapTuDo] = useState(false)
  const [mucChonId, datMucChonId] = useState('')
  const [ten, datTen] = useState('')
  const [sl, datSl] = useState('1')
  const [gia, datGia] = useState('')
  const [ghiChu, datGhiChu] = useState('')

  const tong = items.reduce((s, it) => s + it.lineTotalVnd, 0)

  function chonTuDanhMuc(id: string) {
    datMucChonId(id)
    const found = dsDanhMuc.find((m) => m.id === id)
    if (found) {
      datTen(found.name)
      datGia(String(found.unitPriceVnd))
    }
  }

  async function xuLyThem(e: React.FormEvent) {
    e.preventDefault()
    if (!nhapTuDo && dsDanhMuc.length > 0 && !mucChonId) {
      toast.error('Chọn một sản phẩm/dịch vụ từ bảng giá hoặc chuyển sang Nhập tự do.')
      return
    }
    if (!ten.trim()) return
    try {
      await them({
        dealId,
        catalogItemId: !nhapTuDo && mucChonId ? mucChonId : null,
        productName: ten.trim(),
        quantity: Math.max(1, Number(sl) || 1),
        unitPriceVnd: Math.max(0, Number(gia) || 0),
        note: ghiChu.trim() || null,
      }).unwrap()
      datMucChonId('')
      datTen('')
      datSl('1')
      datGia('')
      datGhiChu('')
      toast.success('Đã thêm sản phẩm và tự động cập nhật giá trị deal.')
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không thêm được sản phẩm.')
    }
  }

  async function xuLyXoa(itemId: string) {
    try {
      await xoa({ dealId, itemId }).unwrap()
      toast.success('Đã xoá sản phẩm khỏi đơn.')
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không xoá được sản phẩm.')
    }
  }

  return (
    <div className="space-y-4">
      {duocSua && (
        <form onSubmit={xuLyThem} className="rounded-lg border p-3.5 space-y-3 bg-muted/20">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
              <PackagePlus className="size-3.5" />
              Thêm sản phẩm / hạng mục vào đơn
            </div>
            {dsDanhMuc.length > 0 && (
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={() => {
                  const next = !nhapTuDo
                  datNhapTuDo(next)
                  datMucChonId('')
                  datTen('')
                  datGia('')
                }}
              >
                {nhapTuDo ? '← Chọn từ bảng giá' : '+ Nhập mục tự do'}
              </button>
            )}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-12">
            {!nhapTuDo && dsDanhMuc.length > 0 ? (
              <div className="sm:col-span-5">
                <Select value={mucChonId} onValueChange={chonTuDanhMuc}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Chọn sản phẩm / dịch vụ *" />
                  </SelectTrigger>
                  <SelectContent>
                    {dsDanhMuc.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name} — {tien(m.unitPriceVnd)}
                        {m.itemType === 'GOODS' && m.trackInventory
                          ? ` (Còn ${m.stockQty ?? 0})`
                          : m.itemType === 'SERVICE'
                            ? ' (Dịch vụ)'
                            : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <Input
                className="sm:col-span-5 h-9"
                placeholder="Tên sản phẩm / gói dịch vụ *"
                value={ten}
                onChange={(e) => datTen(e.target.value)}
                required
              />
            )}
            <Input
              className="sm:col-span-2 h-9"
              type="number"
              min={1}
              placeholder="SL"
              value={sl}
              onChange={(e) => datSl(e.target.value)}
              required
            />
            <Input
              className="sm:col-span-3 h-9"
              type="number"
              min={0}
              step={1000}
              placeholder="Đơn giá (VNĐ)"
              value={gia}
              onChange={(e) => datGia(e.target.value)}
              required
            />
            <Button type="submit" size="sm" className="sm:col-span-2 h-9" disabled={dangThem}>
              {dangThem ? 'Đang thêm…' : 'Thêm'}
            </Button>
          </div>
          <Input
            className="h-8 text-xs"
            placeholder="Ghi chú hạng mục (tuỳ chọn, ví dụ: Giao chiều nay / Xuất VAT)"
            value={ghiChu}
            onChange={(e) => datGhiChu(e.target.value)}
          />
        </form>
      )}

      <div className="rounded-lg border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/35">
              <TableHead>Sản phẩm / Hạng mục</TableHead>
              <TableHead className="text-right w-16">SL</TableHead>
              <TableHead className="text-right">Đơn giá</TableHead>
              <TableHead className="text-right">Thành tiền</TableHead>
              {duocSua && <TableHead className="w-12 text-right" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={duocSua ? 5 : 4} className="text-center py-6 text-xs text-muted-foreground">
                  Đang tải sản phẩm...
                </TableCell>
              </TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={duocSua ? 5 : 4} className="text-center py-6 text-xs text-muted-foreground">
                  Chưa có sản phẩm nào trong đơn. Thêm sản phẩm ở trên để tự tính tổng giá trị deal.
                </TableCell>
              </TableRow>
            ) : (
              items.map((it) => (
                <TableRow key={it.id}>
                  <TableCell>
                    <div className="font-medium text-sm">{it.productName}</div>
                    {it.note && <div className="text-xs text-muted-foreground">{it.note}</div>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-sm">{it.quantity}</TableCell>
                  <TableCell className="text-right tabular-nums text-sm">{tien(it.unitPriceVnd)}</TableCell>
                  <TableCell className="text-right tabular-nums text-sm font-medium">
                    {tien(it.lineTotalVnd)}
                  </TableCell>
                  {duocSua && (
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7 text-destructive"
                        disabled={dangXoa}
                        onClick={() => xuLyXoa(it.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {items.length > 0 && (
          <div className="border-t bg-muted/20 px-4 py-2.5 flex items-center justify-between text-sm">
            <span className="text-muted-foreground font-medium">Tổng giá trị đơn hàng</span>
            <div className="flex items-center gap-3">
              <span className="font-bold tabular-nums">{tien(tong)}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() =>
                  inPhieuPdf({
                    loai: 'BAO_GIA',
                    maPhieu: `BG-${dealId.slice(0, 8).toUpperCase()}`,
                    tenDoanhNghiep,
                    tenKhachHang: 'Khách hàng theo Deal',
                    ngayTao: new Date().toLocaleDateString('vi-VN'),
                    tongTienVnd: tong,
                    hangMuc: items,
                  })
                }
              >
                <Printer className="size-3.5 mr-1" />
                In báo giá (PDF)
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
