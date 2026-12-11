import {
  Activity,
  Cpu,
  DollarSign,
  Download,
  Gauge,
  Search,
  TrendingUp,
} from 'lucide-react'
import { useMemo, useState } from 'react'

import { useTaiNguyenAiAdminQuery } from '@/api/admin'
import { laLoiTruyVan } from '@/api/baseQuery'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

function dinhDangSo(so: number): string {
  return new Intl.NumberFormat('vi-VN').format(so)
}

function dinhDangVnd(so: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(so))} ₫`
}

/** `null` nghia la CHUA DO DUOC, khong phai bang khong. */
function dinhDangDoTre(ms: number | null): string {
  return ms == null ? '—' : `${dinhDangSo(ms)} ms`
}

/** Chi phí một doanh nghiệp vượt mức này thì tô đỏ để người vận hành để mắt. */
const NGUONG_CHI_PHI_CANH_BAO_VND = 250_000
const KHOANG_NGAY = [7, 30, 90] as const

/** Trang giám sát FinOps — tài nguyên AI và chi phí toàn sàn. */
export function AdminAiUsagePage() {
  const [soNgay, datSoNgay] = useState<number>(30)
  const [timKiem, datTimKiem] = useState('')
  const { data: dsAi, isLoading, error } = useTaiNguyenAiAdminQuery({ soNgay })

  const dsSap = useMemo(() => {
    if (!dsAi) return []
    const q = timKiem.trim().toLowerCase()
    return [...dsAi]
      .filter((d) => !q || d.tenDoanhNghiep.toLowerCase().includes(q) || d.maGoi.toLowerCase().includes(q))
      .sort((a, b) => b.tokenDaDung - a.tokenDaDung)
  }, [dsAi, timKiem])

  function xuatCsv() {
    if (dsSap.length === 0) return
    const header = ['STT', 'Doanh nghiệp', 'Gói', 'Token đã dùng', 'Hạn mức token', 'Chi phí (VND)', 'Độ trễ TB (ms)', 'Số lượt xử lý']
    const rows = dsSap.map((ai, idx) => [
      idx + 1,
      `"${ai.tenDoanhNghiep.replace(/"/g, '""')}"`,
      ai.maGoi,
      ai.tokenDaDung,
      ai.tokenHanMuc,
      Math.round(ai.chiPhiVnd),
      ai.doTreTrungBinhMs ?? '',
      ai.soLuotXuLy,
    ])
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tai-nguyen-ai-${soNgay}-ngay.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (error) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertDescription>
            {laLoiTruyVan(error)
              ? error.message
              : 'Không tải được dữ liệu tài nguyên AI từ máy chủ.'}
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  if (isLoading || !dsAi) {
    return (
      <div className="p-6 space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    )
  }

  const tongToken = dsAi.reduce((s, d) => s + d.tokenDaDung, 0)
  const tongChiPhi = dsAi.reduce((s, d) => s + d.chiPhiVnd, 0)
  const tongTuongTac = dsAi.reduce((s, d) => s + d.soLuotXuLy, 0)
  const daDoDoTre = dsAi.filter((d) => d.doTreTrungBinhMs != null)
  const tbLatency =
    daDoDoTre.length > 0
      ? Math.round(daDoDoTre.reduce((s, d) => s + (d.doTreTrungBinhMs ?? 0), 0) / daDoDoTre.length)
      : null

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tài nguyên & Chi phí AI</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Giám sát FinOps trong {soNgay} ngày gần nhất — tổng quan chi phí LLM theo doanh nghiệp
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border p-0.5 bg-muted/40">
            {KHOANG_NGAY.map((n) => (
              <Button
                key={n}
                size="sm"
                variant={soNgay === n ? 'default' : 'ghost'}
                className="h-7 px-2.5 text-xs"
                onClick={() => datSoNgay(n)}
              >
                {n} ngày
              </Button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={xuatCsv} disabled={dsSap.length === 0}>
            <Download className="size-3.5 mr-1.5" />
            Xuất CSV
          </Button>
        </div>
      </div>

      {/* KPI tổng */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center gap-3 pb-2">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <Cpu className="size-5" />
            </div>
            <div>
              <CardDescription className="text-xs">Tổng token tiêu thụ</CardDescription>
              <CardTitle className="text-xl tabular-nums">{dinhDangSo(tongToken)}</CardTitle>
            </div>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 pb-2">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <DollarSign className="size-5" />
            </div>
            <div>
              <CardDescription className="text-xs">Chi phí ước tính</CardDescription>
              <CardTitle className="text-xl tabular-nums">{dinhDangVnd(tongChiPhi)}</CardTitle>
            </div>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 pb-2">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <Activity className="size-5" />
            </div>
            <div>
              <CardDescription className="text-xs">Tổng tương tác</CardDescription>
              <CardTitle className="text-xl tabular-nums">{dinhDangSo(tongTuongTac)}</CardTitle>
            </div>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 pb-2">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <Gauge className="size-5" />
            </div>
            <div>
              <CardDescription className="text-xs">Độ trễ trung bình</CardDescription>
              <CardTitle className="text-xl tabular-nums">{dinhDangDoTre(tbLatency)}</CardTitle>
            </div>
          </CardHeader>
        </Card>
      </div>

      {/* Bảng chi tiết theo doanh nghiệp */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="size-4" />
              Mức tiêu thụ theo doanh nghiệp
            </CardTitle>
            <CardDescription>Sắp xếp theo số token AI giảm dần ({dsSap.length} doanh nghiệp)</CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="size-4 text-muted-foreground absolute left-2.5 top-2.5" />
            <Input
              value={timKiem}
              onChange={(e) => datTimKiem(e.target.value)}
              placeholder="Tìm doanh nghiệp, gói..."
              className="pl-8 h-9"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">#</TableHead>
                <TableHead>Doanh nghiệp</TableHead>
                <TableHead className="text-right">Token dùng</TableHead>
                <TableHead className="text-right">Hạn mức</TableHead>
                <TableHead className="w-[160px]">Mức sử dụng</TableHead>
                <TableHead className="text-right">Chi phí</TableHead>
                <TableHead className="text-right">Độ trễ TB</TableHead>
                <TableHead className="text-right">Tương tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dsSap.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground text-sm">
                    Không có doanh nghiệp nào khớp bộ lọc.
                  </TableCell>
                </TableRow>
              ) : (
                dsSap.map((ai, i) => {
                  const phanTram = ai.tokenHanMuc > 0
                    ? Math.min(100, Math.round((ai.tokenDaDung / ai.tokenHanMuc) * 100))
                    : 0
                  return (
                    <TableRow key={ai.tenantId}>
                      <TableCell className="text-muted-foreground text-sm">{i + 1}</TableCell>
                      <TableCell className="font-medium text-sm">
                        <div>{ai.tenDoanhNghiep}</div>
                        <div className="text-xs text-muted-foreground font-mono">{ai.maGoi}</div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm">
                        {dinhDangSo(ai.tokenDaDung)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm text-muted-foreground">
                        {dinhDangSo(ai.tokenHanMuc)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Progress value={phanTram} className="h-1.5 flex-1" />
                          <span className="text-xs tabular-nums text-muted-foreground w-8 text-right">
                            {phanTram}%
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm">
                        <Badge
                          variant={ai.chiPhiVnd > NGUONG_CHI_PHI_CANH_BAO_VND ? 'destructive' : 'secondary'}
                          className="tabular-nums"
                        >
                          {dinhDangVnd(ai.chiPhiVnd)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm">
                        <span
                          className={
                            ai.doTreTrungBinhMs == null
                              ? 'text-muted-foreground'
                              : ai.doTreTrungBinhMs > 300
                                ? 'text-orange-600'
                                : 'text-emerald-600'
                          }
                        >
                          {dinhDangDoTre(ai.doTreTrungBinhMs)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm">
                        {dinhDangSo(ai.soLuotXuLy)}
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
