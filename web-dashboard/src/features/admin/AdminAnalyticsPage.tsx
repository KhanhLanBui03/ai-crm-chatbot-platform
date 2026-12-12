import { useState } from 'react'
import {
  Bot,
  Building2,
  Cpu,
  DollarSign,
  Gauge,
  MessageSquare,
  Percent,
  RefreshCw,
  ThumbsUp,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { usePhanTichNenTangQuery } from '@/api/admin'
import { NHAN_NHANH_XU_LY } from '@/features/ai-agent/nhan'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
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

/**
 * Phân tích toàn nền tảng — gộp số của mọi doanh nghiệp từ `GET /api/v1/admin/analytics`.
 *
 * Bản trước của trang này dựng quanh một bộ dữ liệu mẫu có ARR, tỉ lệ rời bỏ, biên lợi nhuận
 * gộp và chi phí quy đổi USD. Backend không có nguồn cho những chỉ số đó, nên chúng đã bị gỡ
 * thay vì tiếp tục hiển thị số bịa. Còn lại đúng những gì `analytics.metrics_daily` và
 * `platform.*` đo được thật.
 *
 * Chỉ số trả về `null` nghĩa là CHƯA ĐỦ DỮ LIỆU để tính — hiện gạch ngang, không quy về 0.
 */

const MAU_BIEU_DO = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2']

const NHAN_KENH: Record<string, string> = {
  WEB_WIDGET: 'Web Widget',
  FACEBOOK: 'Facebook',
  ZALO: 'Zalo',
  EMAIL: 'Thư điện tử',
  KHONG_XAC_DINH: 'Không xác định',
}

function dinhDangTien(so: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(so)
}

function dinhDangSo(so: number): string {
  return new Intl.NumberFormat('vi-VN').format(so)
}

/** `null` nghĩa là chưa đo được, khác hẳn với 0. */
function hoacGach(gt: number | null, dinhDang: (n: number) => string): string {
  return gt == null ? '—' : dinhDang(gt)
}

function phanTram(gt: number | null): string {
  return gt == null ? '—' : `${(gt * 100).toFixed(1)}%`
}

export function AdminAnalyticsPage() {
  const [soNgay, datSoNgay] = useState(30)
  const { data: pt, isLoading, error, refetch, isFetching } = usePhanTichNenTangQuery({ soNgay })

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-xl" />
      </div>
    )
  }

  if (error || !pt) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertDescription>
            Không lấy được số liệu phân tích nền tảng từ máy chủ.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const { chiSo } = pt
  const chuaCoSoLieu = chiSo.tongLuotXuLy === 0

  const theKpis = [
    {
      nhan: 'Tổng lượt xử lý',
      giaTri: dinhDangSo(chiSo.tongLuotXuLy),
      icon: Bot,
    },
    {
      nhan: 'Tổng token tiêu thụ',
      giaTri: dinhDangSo(chiSo.tongToken),
      icon: Cpu,
    },
    {
      nhan: 'Tổng chi phí',
      giaTri: dinhDangTien(chiSo.tongChiPhiVnd),
      icon: DollarSign,
    },
    {
      nhan: 'Độ trễ trung bình',
      giaTri: hoacGach(chiSo.doTreTrungBinhMs, (n) => `${dinhDangSo(n)} ms`),
      phu: chiSo.doTreTrungBinhMs == null ? 'Chưa đo được' : undefined,
      icon: Gauge,
    },
    {
      nhan: 'Tỉ lệ từ chối trả lời',
      giaTri: phanTram(chiSo.tiLeTuChoi),
      phu: chiSo.tiLeTuChoi == null ? 'Chưa đủ dữ liệu' : undefined,
      icon: Percent,
    },
    {
      nhan: 'Phản hồi tích cực',
      giaTri: phanTram(chiSo.tiLePhanHoiTichCuc),
      phu: chiSo.tiLePhanHoiTichCuc == null ? 'Chưa ai đánh giá' : undefined,
      icon: ThumbsUp,
    },
  ]

  const duLieuNhanh = pt.phanBoNhanh.map((d, i) => ({
    ten:
      (NHAN_NHANH_XU_LY as Record<string, { nhan: string } | undefined>)[d.ten]?.nhan ??
      d.ten,
    soLuot: d.soLuot,
    mau: MAU_BIEU_DO[i % MAU_BIEU_DO.length],
  }))

  const duLieuKenh = pt.phanBoKenh.map((d, i) => ({
    ten: NHAN_KENH[d.ten] ?? d.ten,
    soLuot: d.soLuot,
    mau: MAU_BIEU_DO[i % MAU_BIEU_DO.length],
  }))

  const tokenLonNhat = Math.max(1, ...pt.topDoanhNghiep.map((t) => t.tokenDaDung))

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Phân tích nền tảng</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {pt.tuNgay} → {pt.denNgay} · tính lúc{' '}
            {new Date(pt.tinhLuc).toLocaleString('vi-VN')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(soNgay)} onValueChange={(v) => datSoNgay(Number(v))}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">7 ngày</SelectItem>
              <SelectItem value="30">30 ngày</SelectItem>
              <SelectItem value="90">90 ngày</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={() => void refetch()} disabled={isFetching}>
            <RefreshCw className={`size-4 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {chuaCoSoLieu && (
        <Alert>
          <AlertDescription>
            Chưa có lượt xử lý nào trong khoảng này. Bảng <code>analytics.metrics_daily</code>{' '}
            trống từ {pt.tuNgay} đến {pt.denNgay}, nên các biểu đồ phía dưới chưa có gì để vẽ.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {theKpis.map((k) => (
          <Card key={k.nhan}>
            <CardHeader className="flex flex-row items-center gap-3 pb-2">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <k.icon className="size-5" />
              </div>
              <div className="min-w-0">
                <CardDescription className="text-xs">{k.nhan}</CardDescription>
                <CardTitle className="text-xl tabular-nums truncate">{k.giaTri}</CardTitle>
                {k.phu && <p className="text-muted-foreground text-xs mt-0.5">{k.phu}</p>}
              </div>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Tiêu thụ token theo ngày</CardTitle>
            <CardDescription>Gộp toàn bộ doanh nghiệp</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={pt.tokenTheoNgay}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="ngay" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip formatter={(v: number) => dinhDangSo(v)} />
                <Area
                  type="monotone"
                  dataKey="token"
                  name="Token"
                  stroke={MAU_BIEU_DO[0]}
                  fill={MAU_BIEU_DO[0]}
                  fillOpacity={0.18}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Phân bố theo nhánh xử lý</CardTitle>
            <CardDescription>Số lượt mỗi nhánh</CardDescription>
          </CardHeader>
          <CardContent>
            {duLieuNhanh.length === 0 ? (
              <p className="text-muted-foreground text-sm italic">Chưa có dữ liệu nhánh.</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={duLieuNhanh}
                    dataKey="soLuot"
                    nameKey="ten"
                    innerRadius={55}
                    outerRadius={95}
                  >
                    {duLieuNhanh.map((d) => (
                      <Cell key={d.ten} fill={d.mau} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => dinhDangSo(v)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tăng trưởng doanh nghiệp và doanh thu</CardTitle>
            <CardDescription>6 tháng gần nhất, luỹ kế tới cuối mỗi tháng</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={pt.tangTruongThang}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="thang" fontSize={11} />
                <YAxis yAxisId="trai" fontSize={11} />
                <YAxis yAxisId="phai" orientation="right" fontSize={11} />
                <Tooltip
                  formatter={(v: number, ten: string) =>
                    ten === 'Doanh thu' ? dinhDangTien(v) : dinhDangSo(v)
                  }
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  yAxisId="trai"
                  dataKey="soDoanhNghiep"
                  name="Doanh nghiệp"
                  fill={MAU_BIEU_DO[0]}
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="phai"
                  type="monotone"
                  dataKey="mrrVnd"
                  name="Doanh thu"
                  stroke={MAU_BIEU_DO[1]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Phân bố theo kênh tiếp nhận</CardTitle>
            <CardDescription>Số lượt mỗi kênh</CardDescription>
          </CardHeader>
          <CardContent>
            {duLieuKenh.length === 0 ? (
              <p className="text-muted-foreground text-sm italic">Chưa có dữ liệu kênh.</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={duLieuKenh} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis type="number" fontSize={11} />
                  <YAxis type="category" dataKey="ten" width={110} fontSize={11} />
                  <Tooltip formatter={(v: number) => dinhDangSo(v)} />
                  <Bar dataKey="soLuot" name="Số lượt" radius={[0, 4, 4, 0]}>
                    {duLieuKenh.map((d) => (
                      <Cell key={d.ten} fill={d.mau} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Cpu className="size-4" />
            Phân bố theo mô hình ngôn ngữ
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pt.phanBoMoHinh.length === 0 ? (
            <p className="text-muted-foreground text-sm italic">Chưa có dữ liệu mô hình.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mô hình</TableHead>
                  <TableHead className="text-right">Số lượt</TableHead>
                  <TableHead className="w-[200px]">Tỉ trọng</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pt.phanBoMoHinh.map((m) => {
                  const tiTrong = Math.round((m.soLuot / Math.max(1, chiSo.tongLuotXuLy)) * 100)
                  return (
                    <TableRow key={m.ten}>
                      <TableCell className="font-mono text-sm">{m.ten}</TableCell>
                      <TableCell className="text-right tabular-nums text-sm">
                        {dinhDangSo(m.soLuot)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Progress value={tiTrong} className="h-1.5 flex-1" />
                          <span className="text-muted-foreground w-8 text-right text-xs tabular-nums">
                            {tiTrong}%
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="size-4" />
            Doanh nghiệp dùng nhiều token nhất
          </CardTitle>
          <CardDescription>Tối đa 10 doanh nghiệp, sắp theo token giảm dần</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">#</TableHead>
                <TableHead>Doanh nghiệp</TableHead>
                <TableHead>Gói</TableHead>
                <TableHead className="text-right">Token</TableHead>
                <TableHead className="w-[160px]">Tỉ trọng</TableHead>
                <TableHead className="text-right">Chi phí</TableHead>
                <TableHead className="text-right">Số lượt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pt.topDoanhNghiep.map((t, i) => (
                <TableRow key={t.tenantId}>
                  <TableCell className="text-muted-foreground text-sm">{i + 1}</TableCell>
                  <TableCell className="font-medium text-sm">{t.tenDoanhNghiep}</TableCell>
                  <TableCell className="font-mono text-xs">{t.maGoi}</TableCell>
                  <TableCell className="text-right tabular-nums text-sm">
                    {dinhDangSo(t.tokenDaDung)}
                  </TableCell>
                  <TableCell>
                    <Progress
                      value={Math.round((t.tokenDaDung / tokenLonNhat) * 100)}
                      className="h-1.5"
                    />
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-sm">
                    {dinhDangTien(t.chiPhiVnd)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-sm">
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="size-3 text-muted-foreground" />
                      {dinhDangSo(t.soLuotXuLy)}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
