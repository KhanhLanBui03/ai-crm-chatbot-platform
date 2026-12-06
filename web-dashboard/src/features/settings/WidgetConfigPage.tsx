import { Check, Copy, MessageCircle, MessageSquareDashed, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { laLoiTruyVan } from '@/api/baseQuery'
import {
  useCauHinhWidgetQuery,
  useLuuCauHinhWidgetMutation,
  useMaNhungWidgetQuery,
  useSinhMaNhungWidgetMutation,
} from '@/api/channels'
import { useAppSelector } from '@/app/store/hooks'
import { SettingsPage } from '@/components/layout/SettingsPage'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { EmptyState } from '@/components/ui/empty-state'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { StatusChip } from '@/components/ui/status-chip'
import { Textarea } from '@/components/ui/textarea'
import { WidgetTestChat } from '@/features/settings/WidgetTestChat'
import type { CauHinhWidget } from '@/types/schema'
import { cn } from '@/utils/cn'

/**
 * SCR018 — cấu hình Web Widget. Mẫu M4, cộng một khung xem trước.
 *
 * Xem trước dựng bằng chính CSS của dashboard chứ **không** nhúng `web-widget` thật: widget thật
 * là TypeScript thuần trong Shadow DOM, kéo nó vào đây là kéo theo cả một bản build khác. Đổi lại,
 * đây chỉ là ước lượng — hình dáng cuối cùng vẫn phải xem trên site thật.
 */
export function WidgetConfigPage() {
  const truyVan = useCauHinhWidgetQuery()
  // Chưa có widget thì máy chủ trả 404 — đó là trạng thái "chưa sinh mã", không phải lỗi
  const chuaCoWidget = laLoiTruyVan(truyVan.error) && truyVan.error.status === 404
  const maNhung = useMaNhungWidgetQuery(undefined, { skip: !truyVan.data })
  const [luu, ketQua] = useLuuCauHinhWidgetMutation()
  const [sinhMa, ketQuaSinh] = useSinhMaNhungWidgetMutation()
  const laQuanTri = useAppSelector((s) => s.auth.nguoiDung?.roleCode === 'TENANT_ADMIN')
  const tenDoanhNghiep = useAppSelector((s) => s.auth.nguoiDung?.tenantName)
  const [nhap, datNhap] = useState<CauHinhWidget | null>(null)
  const [daChep, datDaChep] = useState(false)
  // Giữ NGUYÊN văn bản ô tên miền: nếu dựng lại từ mảng đã lọc dòng trống thì vừa bấm Enter,
  // dòng mới đã bị lọc mất — không bao giờ gõ được tên miền thứ hai.
  const [vanBanTenMien, datVanBanTenMien] = useState('')

  useEffect(() => {
    if (truyVan.data) {
      datNhap(truyVan.data)
      datVanBanTenMien(truyVan.data.allowedDomains.join('\n'))
    }
  }, [truyVan.data])

  const goc = truyVan.data
  const coThayDoi = Boolean(nhap && goc && JSON.stringify(nhap) !== JSON.stringify(goc))
  const dat = <K extends keyof CauHinhWidget>(k: K, v: CauHinhWidget[K]) =>
    datNhap((cu) => (cu ? { ...cu, [k]: v } : cu))

  if (chuaCoWidget) {
    return (
      <SettingsPage
        tieuDe="Web Widget"
        moTa="Khung chat nhúng trên website của bạn. Đổi ở đây là đổi trên mọi trang đã nhúng."
        coThayDoi={false}
        onLuu={() => {}}
        onHuy={() => {}}
        muc={[
          {
            tieuDe: 'Bắt đầu',
            noiDung: (
              <EmptyState
                BieuTuong={MessageSquareDashed}
                tieuDe="Chưa có widget"
                moTa={
                  laQuanTri
                    ? 'Sinh mã nhúng để có khoá công khai và thẻ script dán vào website. Sau đó khai tên miền được phép.'
                    : 'Quản trị viên doanh nghiệp cần sinh mã nhúng trước.'
                }
                thaoTac={
                  laQuanTri
                    ? {
                        nhan: ketQuaSinh.isLoading ? 'Đang sinh…' : 'Sinh mã nhúng',
                        onClick: async () => {
                          try {
                            await sinhMa().unwrap()
                            toast.success('Đã sinh mã nhúng. Khai tên miền được phép rồi lưu.')
                          } catch (loi) {
                            toast.error(laLoiTruyVan(loi) ? loi.message : 'Không sinh được mã nhúng.')
                          }
                        },
                      }
                    : undefined
                }
              />
            ),
          },
        ]}
      />
    )
  }

  return (
    <SettingsPage
      tieuDe="Web Widget"
      moTa="Khung chat nhúng trên website của bạn. Đổi ở đây là đổi trên mọi trang đã nhúng."
      chiDoc={laQuanTri ? undefined : { lyDo: 'Chỉ quản trị viên được thay đổi widget.' }}
      dangTai={truyVan.isLoading || !nhap}
      coThayDoi={coThayDoi}
      dangLuu={ketQua.isLoading}
      loi={ketQua.error}
      onHuy={() => {
        if (!goc) return
        datNhap(goc)
        datVanBanTenMien(goc.allowedDomains.join('\n'))
      }}
      onLuu={async () => {
        if (!nhap) return
        await luu(nhap).unwrap()
        toast.success('Đã lưu. Website áp dụng cấu hình mới ở lần mở khung chat kế tiếp.')
      }}
      panelPhai={
        laQuanTri ? (
          <div className="bg-card flex flex-col gap-3 rounded-xl border p-4 lg:h-full">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-[15px] font-medium">Thử chatbot</h2>
              <p className="text-muted-foreground text-[13px] leading-relaxed">
                Hỏi thử như một khách trước khi dán mã lên website. Cuộc thử không vào Hộp thư,
                không tạo hồ sơ khách và không tính vào hạn mức hội thoại.
              </p>
            </div>
            <WidgetTestChat />
          </div>
        ) : undefined
      }
      muc={[
        {
          tieuDe: 'Trạng thái',
          noiDung: nhap && (
            <Field orientation="horizontal">
              <Checkbox
                id="wg-bat"
                checked={nhap.isActive}
                onCheckedChange={(v) => dat('isActive', v === true)}
              />
              <FieldLabel htmlFor="wg-bat">Bật widget trên website</FieldLabel>
              <FieldDescription>
                Tắt thì mọi trang đã nhúng hiện "dịch vụ tạm ngừng" ngay, không cần gỡ mã.
              </FieldDescription>
            </Field>
          ),
        },
        {
          tieuDe: 'Giao diện',
          noiDung: nhap && (
            <div className="flex flex-col gap-4 lg:flex-row">
              <div className="flex flex-1 flex-col gap-4">
                <Field>
                  <FieldLabel htmlFor="wg-mau">Màu chủ đạo</FieldLabel>
                  <div className="flex items-center gap-2">
                    <input
                      id="wg-mau"
                      type="color"
                      className="border-input size-9 shrink-0 cursor-pointer rounded-lg border bg-transparent p-1"
                      value={nhap.primaryColor ?? '#2a78d6'}
                      onChange={(e) => dat('primaryColor', e.target.value)}
                    />
                    <Input
                      className="max-w-28 font-mono"
                      value={nhap.primaryColor ?? ''}
                      onChange={(e) => dat('primaryColor', e.target.value)}
                    />
                  </div>
                </Field>

                <Field>
                  <FieldLabel htmlFor="wg-vitri">Vị trí</FieldLabel>
                  <Select
                    value={nhap.position}
                    onValueChange={(v) => dat('position', v as CauHinhWidget['position'])}
                  >
                    <SelectTrigger id="wg-vitri">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BOTTOM_RIGHT">Góc dưới bên phải</SelectItem>
                      <SelectItem value="BOTTOM_LEFT">Góc dưới bên trái</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel htmlFor="wg-ten">Tên hiển thị</FieldLabel>
                  <Input
                    id="wg-ten"
                    maxLength={60}
                    placeholder={tenDoanhNghiep ?? 'Tên doanh nghiệp'}
                    value={nhap.displayName ?? ''}
                    onChange={(e) => dat('displayName', e.target.value)}
                  />
                  <FieldDescription>
                    Hiện trên đầu khung chat. Bỏ trống thì dùng tên doanh nghiệp.
                  </FieldDescription>
                </Field>

                <Field>
                  <FieldLabel htmlFor="wg-chao">Lời chào</FieldLabel>
                  <Textarea
                    id="wg-chao"
                    rows={2}
                    className="resize-none"
                    value={nhap.greetingMessage ?? ''}
                    onChange={(e) => dat('greetingMessage', e.target.value)}
                  />
                  <FieldDescription>
                    Hiện ngay khi khách mở khung chat, trước cả khi họ gõ gì.
                  </FieldDescription>
                </Field>
              </div>

              <XemTruoc cauHinh={nhap} tenMacDinh={tenDoanhNghiep} />
            </div>
          ),
        },
        {
          tieuDe: 'Tên miền cho phép',
          moTa:
            'Khoá công khai nằm lộ trong mã nguồn trang web — ai cũng đọc được. Danh sách này mới ' +
            'là thứ chặn người khác nhúng widget của bạn lên site của họ.',
          noiDung: nhap && (
            <Field>
              <FieldLabel htmlFor="wg-mien">Mỗi dòng một tên miền</FieldLabel>
              <Textarea
                id="wg-mien"
                rows={4}
                className="resize-none font-mono text-[13px]"
                value={vanBanTenMien}
                onChange={(e) => {
                  datVanBanTenMien(e.target.value)
                  dat(
                    'allowedDomains',
                    e.target.value.split('\n').map((d) => d.trim()).filter(Boolean),
                  )
                }}
              />
              <FieldDescription>
                Khai <code>cattuong.vn</code> là nhận luôn <code>www.cattuong.vn</code>. Muốn mọi tên
                miền con thì khai <code>*.cattuong.vn</code>. Chạy thử trên máy thì khai{' '}
                <code>localhost</code>. Danh sách trống thì widget không chạy ở đâu cả.
              </FieldDescription>
            </Field>
          ),
        },
        {
          tieuDe: 'Mã nhúng',
          moTa: 'Dán ngay trước thẻ đóng </body> của mọi trang muốn có khung chat.',
          noiDung: (
            <div className="flex min-w-0 flex-col gap-2">
              {/* Mã nhúng là một dòng rất dài — cho xuống dòng thay vì đẩy cả trang tràn ngang */}
              <pre className="bg-muted rounded-lg p-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
                {maNhung.data?.snippet ?? 'Đang tải…'}
              </pre>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!maNhung.data}
                  onClick={async () => {
                    await navigator.clipboard.writeText(maNhung.data!.snippet)
                    datDaChep(true)
                    toast.success('Đã chép mã nhúng.')
                    setTimeout(() => datDaChep(false), 2000)
                  }}
                >
                  {daChep ? <Check /> : <Copy />}
                  {daChep ? 'Đã chép' : 'Chép mã'}
                </Button>
                <span className="text-muted-foreground text-xs">
                  Chỉ cần dán một lần — đổi màu, lời chào, tên miền không phải chép lại.
                </span>
              </div>
            </div>
          ),
        },
      ]}
    />
  )
}

/** Ước lượng hình dáng widget bằng CSS của dashboard, không nhúng bản build thật. */
function XemTruoc({ cauHinh, tenMacDinh }: { cauHinh: CauHinhWidget; tenMacDinh?: string | null }) {
  const mau = cauHinh.primaryColor ?? '#2a78d6'
  const trai = cauHinh.position === 'BOTTOM_LEFT'

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground text-xs">Xem trước</span>
        <StatusChip sacThai="neutral">Ước lượng</StatusChip>
      </div>
      <div
        className={cn(
          'bg-muted/40 relative h-64 w-64 shrink-0 overflow-hidden rounded-lg border',
          trai ? 'flex justify-start' : 'flex justify-end',
        )}
      >
        <div className="flex w-52 flex-col self-end p-3">
          <div
            className="flex items-center gap-2 rounded-t-xl px-3 py-2 text-white"
            style={{ backgroundColor: mau }}
          >
            <MessageCircle className="size-3.5" />
            {/* Cùng quy tắc với widget thật: tên tự đặt, không có thì tên doanh nghiệp */}
            <span className="flex-1 truncate text-xs font-medium">
              {cauHinh.displayName?.trim() || tenMacDinh || 'Hỗ trợ trực tuyến'}
            </span>
            <X className="size-3 opacity-70" />
          </div>
          <div className="bg-background flex flex-col gap-2 rounded-b-xl border border-t-0 p-2.5">
            <div className="bg-muted rounded-lg px-2.5 py-1.5 text-[11px] leading-snug">
              {cauHinh.greetingMessage || 'Chào bạn!'}
            </div>
            <div className="border-input text-muted-foreground rounded-lg border px-2.5 py-1.5 text-[11px]">
              Nhập tin nhắn…
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
