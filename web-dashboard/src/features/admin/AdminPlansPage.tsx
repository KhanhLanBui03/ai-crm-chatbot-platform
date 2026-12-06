import { Cpu, FileText, Globe, Info, MessageSquare, Users } from 'lucide-react'

import { useDanhSachGoiAdminQuery } from '@/api/admin'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

function dinhDangTien(so: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(so)
}

function dinhDangSo(so: number): string {
  return new Intl.NumberFormat('vi-VN').format(so)
}

/**
 * Danh mục gói dịch vụ — chỉ xem.
 *
 * Trang này từng có nút "Chỉnh sửa" mở hộp thoại sửa giá và hạn mức. Nút đó chưa bao giờ ghi
 * được: `V111__grants_cho_crm_app.sql` đã thu hồi INSERT/UPDATE/DELETE trên
 * `platform.subscription_plans` của vai trò `crm_app`, và backend cũng không có endpoint
 * `PATCH /api/v1/admin/plans/{code}`. Trước đây lỗi bị nuốt rồi hiện "đã cập nhật" trên
 * dữ liệu mẫu trong bộ nhớ trình duyệt — tải lại trang là mất.
 *
 * Muốn mở lại chức năng sửa thì cần một hàm `SECURITY DEFINER` theo mẫu V118/V140, rồi mới
 * thêm endpoint và dựng lại biểu mẫu.
 */
export function AdminPlansPage() {
  const { data: dsGoi, isLoading, error } = useDanhSachGoiAdminQuery()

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
          Giá và hạn mức của từng gói thuê bao, kèm số doanh nghiệp đang dùng
        </p>
      </div>

      <Alert>
        <Info className="size-4" />
        <AlertDescription>
          Chỉ xem. Danh mục gói do quản trị nền tảng định nghĩa ở tầng cơ sở dữ liệu, ứng dụng
          không có quyền ghi.
        </AlertDescription>
      </Alert>

      {!dsGoi || dsGoi.length === 0 ? (
        <p className="text-muted-foreground text-sm italic">Chưa có gói dịch vụ nào.</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {dsGoi.map((goi) => (
            <Card key={goi.code} className="relative overflow-hidden flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{goi.name}</CardTitle>
                  <Badge
                    variant={goi.soDoanhNghiepDangDung > 0 ? 'default' : 'secondary'}
                    className="tabular-nums"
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
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
