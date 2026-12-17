import { Edit3, Package, Plus, Search, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { laLoiTruyVan } from '@/api/baseQuery'
import {
  useDanhSachDanhMucQuery,
  useImportDanhMucMutation,
  useSuaMucDanhMucMutation,
  useTaoMucDanhMucMutation,
  useXoaMucDanhMucMutation,
  type LoaiMucDanhMuc,
  type MucDanhMuc,
  type TrangThaiDanhMuc,
} from '@/api/catalog'
import { useAppSelector } from '@/app/store/hooks'
import { Badge } from '@/components/ui/badge'
import { StatusChip } from '@/components/ui/status-chip'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { tien } from '@/features/leads/nhan'

const CSV_MAU = `sku,name,item_type,unit,unit_price_vnd,stock_qty
ML-INV-15,Máy lạnh Inverter 1.5HP,GOODS,Bộ,11500000,12
LAP-01,Gói công lắp đặt & vật tư ống đồng,SERVICE,Gói,850000,`;

/** Ngưỡng cảnh báo sắp hết hàng — áp cho hàng hóa có theo dõi kho (tồn 1..NGUONG_SAP_HET). */
const NGUONG_SAP_HET = 5

export function CatalogPage() {
  const laAdmin = useAppSelector((s) => s.auth.nguoiDung?.roleCode === 'TENANT_ADMIN')
  const [tuKhoa, datTuKhoa] = useState('')
  const [loaiLoc, datLoaiLoc] = useState<'ALL' | LoaiMucDanhMuc>('ALL')
  const [trang, datTrang] = useState(0)

  const { data, isLoading } = useDanhSachDanhMucQuery({
    q: tuKhoa.trim() || undefined,
    itemType: loaiLoc === 'ALL' ? undefined : loaiLoc,
    page: trang,
    size: 20,
  })
  const [tao, { isLoading: dangTao }] = useTaoMucDanhMucMutation()
  const [sua, { isLoading: dangSua }] = useSuaMucDanhMucMutation()
  const [xoa] = useXoaMucDanhMucMutation()
  const [importCsv, { isLoading: dangImport }] = useImportDanhMucMutation()

  const [moForm, datMoForm] = useState(false)
  const [dangChinh, datDangChinh] = useState<MucDanhMuc | null>(null)
  const [sku, datSku] = useState('')
  const [ten, datTen] = useState('')
  const [loai, datLoai] = useState<LoaiMucDanhMuc>('GOODS')
  const [donVi, datDonVi] = useState('Cái')
  const [gia, datGia] = useState('')
  const [theoDoiKho, datTheoDoiKho] = useState(false)
  const [tonKho, datTonKho] = useState('0')
  const [trangThai, datTrangThai] = useState<TrangThaiDanhMuc>('ACTIVE')
  const [moTa, datMoTa] = useState('')

  const [moImport, datMoImport] = useState(false)
  const [noiDungCsv, datNoiDungCsv] = useState('')
  const [tenTep, datTenTep] = useState<string | null>(null)

  function moTaoMoi() {
    datDangChinh(null)
    datSku('')
    datTen('')
    datLoai('GOODS')
    datDonVi('Cái')
    datGia('')
    datTheoDoiKho(true)
    datTonKho('10')
    datTrangThai('ACTIVE')
    datMoTa('')
    datMoForm(true)
  }

  function moSua(m: MucDanhMuc) {
    datDangChinh(m)
    datSku(m.sku ?? '')
    datTen(m.name)
    datLoai(m.itemType)
    datDonVi(m.unit)
    datGia(String(m.unitPriceVnd))
    datTheoDoiKho(m.trackInventory)
    datTonKho(m.stockQty == null ? '0' : String(m.stockQty))
    datTrangThai(m.status)
    datMoTa(m.description ?? '')
    datMoForm(true)
  }

  async function xuLyLuu(e: React.FormEvent) {
    e.preventDefault()
    if (!ten.trim()) return
    const track = loai === 'GOODS' && theoDoiKho
    try {
      if (dangChinh) {
        await sua({
          id: dangChinh.id,
          sku: sku.trim() || null,
          name: ten.trim(),
          itemType: loai,
          unit: donVi.trim() || (loai === 'SERVICE' ? 'Gói' : 'Cái'),
          unitPriceVnd: Math.max(0, Number(gia) || 0),
          trackInventory: track,
          stockQty: track ? Math.max(0, Number(tonKho) || 0) : null,
          status: trangThai,
          description: moTa.trim() || null,
        }).unwrap()
        toast.success('Đã cập nhật bảng giá.')
      } else {
        await tao({
          sku: sku.trim() || null,
          name: ten.trim(),
          itemType: loai,
          unit: donVi.trim() || (loai === 'SERVICE' ? 'Gói' : 'Cái'),
          unitPriceVnd: Math.max(0, Number(gia) || 0),
          trackInventory: track,
          stockQty: track ? Math.max(0, Number(tonKho) || 0) : null,
          description: moTa.trim() || null,
        }).unwrap()
        toast.success('Đã thêm vào danh mục Sản phẩm & Dịch vụ.')
      }
      datMoForm(false)
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không lưu được mục danh mục.')
    }
  }

  async function xuLyXoa(m: MucDanhMuc) {
    try {
      await xoa(m.id).unwrap()
      toast.success(`Đã xóa "${m.name}" khỏi danh mục.`)
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không xóa được.')
    }
  }

  async function xuLyImport() {
    if (!noiDungCsv.trim()) return
    try {
      const kq = await importCsv({ csv: noiDungCsv }).unwrap()
      toast.success(
        `Đã thêm ${kq.imported} mục mới, cập nhật ${kq.updated} mục${kq.skipped > 0 ? `, bỏ qua ${kq.skipped} dòng` : ''}.`,
      )
      if (kq.errors.length > 0) {
        toast.warning(kq.errors.slice(0, 2).join(' · '))
      }
      datNoiDungCsv('')
      datTenTep(null)
      datMoImport(false)
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không import được CSV.')
    }
  }

  const items = data?.items ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Package className="size-5 text-primary" />
            Sản phẩm &amp; Dịch vụ
          </h1>
          <p className="text-sm text-muted-foreground">
            Bảng giá chuẩn dùng chung khi lập Deal và tự động trừ/hoàn tồn kho cho hàng hóa có quản lý kho.
          </p>
        </div>
        {laAdmin && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => datMoImport(true)}>
              <Upload className="size-4 mr-1.5" />
              Import CSV
            </Button>
            <Button size="sm" onClick={moTaoMoi}>
              <Plus className="size-4 mr-1.5" />
              Thêm mới
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="size-4 absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input
                className="pl-8 h-9"
                placeholder="Tìm theo tên hoặc mã SKU..."
                value={tuKhoa}
                onChange={(e) => {
                  datTuKhoa(e.target.value)
                  datTrang(0)
                }}
              />
            </div>
            <Select
              value={loaiLoc}
              onValueChange={(v) => {
                datLoaiLoc(v as 'ALL' | LoaiMucDanhMuc)
                datTrang(0)
              }}
            >
              <SelectTrigger className="w-[170px] h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả loại</SelectItem>
                <SelectItem value="GOODS">Hàng hóa</SelectItem>
                <SelectItem value="SERVICE">Dịch vụ / Gói</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SKU</TableHead>
                    <TableHead>Tên sản phẩm / dịch vụ</TableHead>
                    <TableHead>Loại</TableHead>
                    <TableHead>Đơn vị</TableHead>
                    <TableHead className="text-right">Đơn giá</TableHead>
                    <TableHead className="text-right">Tồn kho</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    {laAdmin && <TableHead className="w-24" />}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={laAdmin ? 8 : 7} className="text-center text-muted-foreground py-8">
                        Chưa có sản phẩm hay dịch vụ nào. Thêm mới hoặc Import CSV để nhân viên chọn nhanh khi chốt Deal.
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="font-mono text-xs text-muted-foreground">{m.sku ?? '—'}</TableCell>
                        <TableCell>
                          <div className="font-medium">{m.name}</div>
                          {m.description && (
                            <div className="text-xs text-muted-foreground line-clamp-1">{m.description}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={m.itemType === 'SERVICE' ? 'secondary' : 'outline'}>
                            {m.itemType === 'SERVICE' ? 'Dịch vụ' : 'Hàng hóa'}
                          </Badge>
                        </TableCell>
                        <TableCell>{m.unit}</TableCell>
                        <TableCell className="text-right tabular-nums font-medium">
                          {tien(m.unitPriceVnd)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {m.itemType === 'SERVICE' || !m.trackInventory ? (
                            <span className="text-xs text-muted-foreground">Không tính kho</span>
                          ) : (
                            <div className="flex justify-end">
                              {(() => {
                                const ton = m.stockQty ?? 0
                                if (ton === 0)
                                  return <StatusChip sacThai="destructive">Hết hàng</StatusChip>
                                if (ton <= NGUONG_SAP_HET)
                                  return <StatusChip sacThai="warning">Sắp hết ({ton})</StatusChip>
                                return <span className="text-foreground">{ton}</span>
                              })()}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          {m.status !== 'ACTIVE' ? (
                            <Badge variant="secondary">Ngừng bán</Badge>
                          ) : m.itemType === 'GOODS' && m.trackInventory && (m.stockQty ?? 0) === 0 ? (
                            <Badge variant="destructive">Hết hàng</Badge>
                          ) : (
                            <Badge variant="default">Đang bán</Badge>
                          )}
                        </TableCell>
                        {laAdmin && (
                          <TableCell className="text-right space-x-1">
                            <Button variant="ghost" size="icon" className="size-8" onClick={() => moSua(m)}>
                              <Edit3 className="size-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="size-8" onClick={() => xuLyXoa(m)}>
                              <Trash2 className="size-4 text-destructive" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              {data && data.totalItems > 0 && (
                <div className="mt-4">
                  <Pagination
                    trang={trang}
                    tongSoTrang={data.totalPages}
                    tongSoMuc={data.totalItems}
                    coTrang={data.size}
                    onDoiTrang={datTrang}
                  />
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={moForm} onOpenChange={datMoForm}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{dangChinh ? 'Sửa sản phẩm / dịch vụ' : 'Thêm sản phẩm / dịch vụ'}</DialogTitle>
            <DialogDescription>
              Dùng chung cho mọi ngành nghề: chọn Dịch vụ nếu không quản lý tồn kho.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={xuLyLuu} className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <Label>Loại</Label>
                <Select
                  value={loai}
                  onValueChange={(v) => {
                    const next = v as LoaiMucDanhMuc
                    datLoai(next)
                    if (next === 'SERVICE') {
                      datTheoDoiKho(false)
                      if (donVi === 'Cái') datDonVi('Gói')
                    } else if (donVi === 'Gói') {
                      datDonVi('Cái')
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GOODS">Hàng hóa</SelectItem>
                    <SelectItem value="SERVICE">Dịch vụ / Gói</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Mã SKU (tùy chọn)</Label>
                <Input value={sku} onChange={(e) => datSku(e.target.value)} placeholder="VD: ML-15HP" />
              </div>
              <div className="space-y-1">
                <Label>Đơn vị tính</Label>
                <Input value={donVi} onChange={(e) => datDonVi(e.target.value)} placeholder="Cái / Gói / Lần" />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Tên sản phẩm / dịch vụ *</Label>
              <Input value={ten} onChange={(e) => datTen(e.target.value)} required placeholder="VD: Máy lạnh Inverter 1.5HP hoặc Gói khám tổng quát" />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label>Đơn giá niêm yết (VND)</Label>
                <Input type="number" min={0} value={gia} onChange={(e) => datGia(e.target.value)} placeholder="0" />
              </div>
              {dangChinh && (
                <div className="space-y-1">
                  <Label>Trạng thái</Label>
                  <Select value={trangThai} onValueChange={(v) => datTrangThai(v as TrangThaiDanhMuc)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ACTIVE">Đang bán</SelectItem>
                      <SelectItem value="INACTIVE">Ngừng bán</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {loai === 'GOODS' && (
              <div className="rounded-md border p-3 space-y-2.5 bg-muted/20">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="track-inv"
                    checked={theoDoiKho}
                    onCheckedChange={(v) => datTheoDoiKho(Boolean(v))}
                  />
                  <Label htmlFor="track-inv" className="cursor-pointer">
                    Theo dõi tồn kho (tự trừ khi chốt Thắng &amp; hoàn lại khi hủy đơn)
                  </Label>
                </div>
                {theoDoiKho && (
                  <div className="space-y-1">
                    <Label>Số lượng tồn kho hiện tại</Label>
                    <Input type="number" min={0} value={tonKho} onChange={(e) => datTonKho(e.target.value)} />
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1">
              <Label>Mô tả ngắn (tùy chọn)</Label>
              <Input value={moTa} onChange={(e) => datMoTa(e.target.value)} placeholder="Bảo hành, quy cách, ghi chú..." />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => datMoForm(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={dangTao || dangSua}>
                {dangTao || dangSua ? 'Đang lưu...' : 'Lưu'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={moImport} onOpenChange={datMoImport}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Import bảng giá từ file CSV</DialogTitle>
            <DialogDescription>
              Chọn file <code>.csv</code> (UTF-8) theo cột: <code>sku,name,item_type,unit,unit_price_vnd,stock_qty</code>.
              SKU đã có sẽ được <strong>cập nhật</strong> (giá, tên, tồn…), SKU mới sẽ được thêm.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Input
              type="file"
              accept=".csv,.txt"
              className="max-w-xs h-9 text-xs file:mr-2 file:text-xs"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                file.text().then((txt) => {
                  datNoiDungCsv(txt.replace(/^\uFEFF/, ''))
                  datTenTep(file.name)
                })
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const blob = new Blob(['\uFEFF' + CSV_MAU], { type: 'text/csv;charset=utf-8;' })
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url
                a.download = 'bang-gia-mau.csv'
                a.click()
                URL.revokeObjectURL(url)
              }}
            >
              Tải CSV mẫu
            </Button>
          </div>
          {tenTep && (
            <p className="text-muted-foreground text-[13px]">
              Đã chọn <span className="text-foreground font-medium">{tenTep}</span> —{' '}
              {noiDungCsv.split(/\r?\n/).filter((d) => d.trim()).length} dòng (gồm cả dòng tiêu đề).
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => datMoImport(false)}>
              Đóng
            </Button>
            <Button onClick={xuLyImport} disabled={dangImport || !noiDungCsv.trim()}>
              {dangImport ? 'Đang nạp...' : 'Nạp vào danh mục'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
