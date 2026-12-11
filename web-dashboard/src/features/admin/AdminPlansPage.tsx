import { Cpu, FileText, Globe, MessageSquare, Pencil, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { useCapNhatGoiAdminMutation, useDanhSachGoiAdminQuery } from '@/api/admin'
import { laLoiTruyVan } from '@/api/baseQuery'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import type { GoiDichVuAdmin } from '@/types/admin'

function dinhDangTien(so: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(so)
}

function dinhDangSo(so: number): string {
  return new Intl.NumberFormat('vi-VN').format(so)
}

export function AdminPlansPage() {
  const { data: dsGoi, isLoading, error } = useDanhSachGoiAdminQuery()
  const [capNhatGoi, { isLoading: dangLuu }] = useCapNhatGoiAdminMutation()

  const [goiDangSua, datGoiDangSua] = useState<GoiDichVuAdmin | null>(null)
  const [ten, datTen] = useState('')
  const [gia, datGia] = useState('0')
  const [maxUsers, datMaxUsers] = useState('1')
  const [convQuota, datConvQuota] = useState('100')
  const [tokenQuota, datTokenQuota] = useState('10000')
  const [maxDocs, datMaxDocs] = useState('10')
  const [maxChannels, datMaxChannels] = useState('1')

  function moSua(goi: GoiDichVuAdmin) {
    datGoiDangSua(goi)
    datTen(goi.name)
    datGia(String(goi.monthlyPriceVnd))
    datMaxUsers(String(goi.maxUsers))
    datConvQuota(String(goi.conversationQuota))
    datTokenQuota(String(goi.aiTokenQuota))
    datMaxDocs(String(goi.maxDocuments))
    datMaxChannels(String(goi.maxChannels))
  }

  async function luuGoi(e: React.FormEvent) {
    e.preventDefault()
    if (!goiDangSua) return
    try {
      await capNhatGoi({
        code: goiDangSua.code,
        body: {
          name: ten.trim(),
          monthlyPriceVnd: Number(gia) || 0,
          maxUsers: Math.max(1, Number(maxUsers) || 1),
          conversationQuota: Math.max(1, Number(convQuota) || 1),
          aiTokenQuota: Math.max(1000, Number(tokenQuota) || 1000),
          maxDocuments: Math.max(1, Number(maxDocs) || 1),
          maxChannels: Math.max(1, Number(maxChannels) || 1),
        },
      }).unwrap()
      toast.success(`Đã cập nhật gói ${goiDangSua.code}.`)
      datGoiDangSua(null)
    } catch (err) {
      toast.error(laLoiTruyVan(err) ? err.message : 'Không cập nhật được gói dịch vụ.')
    }
  }

  if (isLoading) {
    return (
      <div className="p-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-80 rounded-xl" />
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertDescription>
            Không lấy được danh mục gói dịch vụ từ máy chủ.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Danh mục gói dịch vụ</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Quản lý giá và hạn mức từng gói thuê bao, kèm số doanh nghiệp đang dùng
        </p>
      </div>

      {!dsGoi || dsGoi.length === 0 ? (
        <p className="text-muted-foreground text-sm italic">Chưa có gói dịch vụ nào.</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {dsGoi.map((goi) => (
            <Card key={goi.code} className="relative overflow-hidden flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-lg">{goi.name}</CardTitle>
                  <Badge
                    variant={goi.soDoanhNghiepDangDung > 0 ? 'default' : 'secondary'}
                    className="tabular-nums shrink-0"
                  >
                    {goi.soDoanhNghiepDangDung} DN
                  </Badge>
                </div>
                <CardDescription className="text-xs font-mono">{goi.code}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 space-y-3">
                <div className="text-center pb-3 border-b">
                  <span className="text-2xl font-bold tabular-nums">
                    {goi.monthlyPriceVnd === 0 ? 'Miễn phí' : dinhDangTien(goi.monthlyPriceVnd)}
                  </span>
                  {goi.monthlyPriceVnd > 0 && (
                    <span className="text-muted-foreground text-sm"> / tháng</span>
                  )}
                </div>
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center gap-2.5">
                    <Users className="size-4 text-muted-foreground shrink-0" />
                    <span>{dinhDangSo(goi.maxUsers)} người dùng</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <MessageSquare className="size-4 text-muted-foreground shrink-0" />
                    <span>{dinhDangSo(goi.conversationQuota)} hội thoại/chu kỳ</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Cpu className="size-4 text-muted-foreground shrink-0" />
                    <span>{dinhDangSo(goi.aiTokenQuota)} token AI/chu kỳ</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <FileText className="size-4 text-muted-foreground shrink-0" />
                    <span>{dinhDangSo(goi.maxDocuments)} tài liệu</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Globe className="size-4 text-muted-foreground shrink-0" />
                    <span>{goi.maxChannels} kênh</span>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="pt-0">
                <Button variant="outline" size="sm" className="w-full" onClick={() => moSua(goi)}>
                  <Pencil className="size-3.5 mr-1.5" />
                  Chỉnh sửa
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={Boolean(goiDangSua)} onOpenChange={(o) => !o && datGoiDangSua(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Chỉnh sửa gói {goiDangSua?.code}</DialogTitle>
            <DialogDescription>
              Thay đổi có hiệu lực ngay cho hạn mức và bảng giá hiển thị trên nền tảng.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={luuGoi} className="space-y-3">
            <Field>
              <FieldLabel>Tên gói</FieldLabel>
              <Input value={ten} onChange={(e) => datTen(e.target.value)} required />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel>Giá / tháng (VNĐ)</FieldLabel>
                <Input
                  type="number"
                  min={0}
                  step={1000}
                  value={gia}
                  onChange={(e) => datGia(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel>Số người dùng tối đa</FieldLabel>
                <Input
                  type="number"
                  min={1}
                  value={maxUsers}
                  onChange={(e) => datMaxUsers(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel>Hội thoại / chu kỳ</FieldLabel>
                <Input
                  type="number"
                  min={1}
                  value={convQuota}
                  onChange={(e) => datConvQuota(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel>Token AI / chu kỳ</FieldLabel>
                <Input
                  type="number"
                  min={1000}
                  step={1000}
                  value={tokenQuota}
                  onChange={(e) => datTokenQuota(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel>Số tài liệu tối đa</FieldLabel>
                <Input
                  type="number"
                  min={1}
                  value={maxDocs}
                  onChange={(e) => datMaxDocs(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel>Số kênh tối đa</FieldLabel>
                <Input
                  type="number"
                  min={1}
                  value={maxChannels}
                  onChange={(e) => datMaxChannels(e.target.value)}
                  required
                />
              </Field>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => datGoiDangSua(null)}>
                Huỷ
              </Button>
              <Button type="submit" disabled={dangLuu}>
                {dangLuu ? 'Đang lưu…' : 'Lưu thay đổi'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
