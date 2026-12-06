import {
  Building2,
  CreditCard,
  Gauge,
  KeyRound,
  Puzzle,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { useAppSelector } from '@/app/store/hooks'
import { StatusChip } from '@/components/ui/status-chip'

interface MucCaiDat {
  duongDan: string
  nhan: string
  moTa: string
  BieuTuong: LucideIcon
  /** Chỉ quản trị doanh nghiệp thấy. */
  chiQuanTri?: boolean
}

const MUC: { nhom: string; muc: MucCaiDat[] }[] = [
  {
    nhom: 'Tài khoản cá nhân',
    muc: [
      {
        duongDan: '/cai-dat/bao-mat',
        nhan: 'Bảo mật 2 lớp (Google Authenticator)',
        moTa: 'Yêu cầu mã 6 số trên điện thoại mỗi khi đăng nhập bằng mật khẩu.',
        BieuTuong: KeyRound,
      },
    ],
  },
  {
    nhom: 'Doanh nghiệp',
    muc: [
      {
        duongDan: '/cai-dat/doanh-nghiep',
        nhan: 'Hồ sơ doanh nghiệp',
        moTa: 'Tên, ngành hàng, múi giờ, giọng điệu của tác tử AI, chính sách lưu trữ.',
        BieuTuong: Building2,
      },
      {
        duongDan: '/cai-dat/nguoi-dung',
        nhan: 'Người dùng',
        moTa: 'Mời đồng nghiệp, đổi vai trò, vô hiệu hoá tài khoản.',
        BieuTuong: Users,
        chiQuanTri: true,
      },
      {
        duongDan: '/cai-dat/phan-quyen',
        nhan: 'Phân quyền',
        moTa: 'Ma trận quyền của hai vai trò TENANT_ADMIN và AGENT.',
        BieuTuong: ShieldCheck,
        chiQuanTri: true,
      },
    ],
  },
  {
    nhom: 'Gói và mức dùng',
    muc: [
      {
        duongDan: '/cai-dat/thue-bao',
        nhan: 'Thuê bao và gói dịch vụ',
        moTa: 'Gói hiện tại, chu kỳ, và bảng so sánh bốn gói.',
        BieuTuong: CreditCard,
        chiQuanTri: true,
      },
      {
        duongDan: '/cai-dat/han-muc',
        nhan: 'Hạn mức sử dụng',
        moTa: 'Hội thoại, token, người dùng, tài liệu trong chu kỳ hiện tại.',
        BieuTuong: Gauge,
      },
    ],
  },
  {
    nhom: 'Kết nối',
    muc: [
      /*
       * Mục "Kênh" (`/cai-dat/kenh`) đã gỡ khỏi đây, không xoá màn.
       *
       * Màn đó gọi `GET|POST|DELETE /api/v1/channels` để quản lý nhiều kênh tiếp nhận. Hợp đồng
       * `docs/openapi/dashboard-api.yaml` có khai, nhưng java-core chưa hiện thực, mà gateway đẩy
       * mọi `/api/v1/**` sang java-core nên lời gọi chắc chắn trả 404.
       *
       * Hệ thống hiện chỉ có đúng một kênh là Web Widget, cấu hình ở mục ngay dưới, nên màn quản
       * lý nhiều kênh chưa có việc để làm. Để lại lối vào thì người dùng bấm vào chỉ gặp lỗi và
       * hiểu nhầm là hỏng. Khi nào nối Zalo OA hoặc Messenger thì viết endpoint rồi mở lại mục này.
       */
      {
        duongDan: '/cai-dat/widget',
        nhan: 'Web Widget',
        moTa: 'Màu sắc, lời chào, mã nhúng cho website.',
        BieuTuong: Puzzle,
        chiQuanTri: true,
      },
    ],
  },
]

/**
 * Trang chủ của khu cài đặt.
 *
 * Không phải một màn hình trong danh sách SCR — nó là điều hướng. Nhét mười mục cài đặt vào
 * thanh bên là làm loãng bảy mục nghiệp vụ mà nhân viên dùng mỗi ngày; gom vào một chỗ thì thanh
 * bên giữ được đúng những gì mở thường xuyên.
 */
export function SettingsIndexPage() {
  const laQuanTri = useAppSelector((s) => s.auth.nguoiDung?.roleCode === 'TENANT_ADMIN')

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="flex max-w-3xl flex-col gap-6 p-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-xl font-semibold tracking-tight">Cài đặt</h1>
          <p className="text-muted-foreground text-[13px]">
            Cấu hình của doanh nghiệp và của riêng tài khoản bạn.
          </p>
        </div>

        {MUC.map((n) => (
          <section key={n.nhom} className="flex flex-col gap-2">
            <h2 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              {n.nhom}
            </h2>
            <div className="flex flex-col gap-1.5">
              {n.muc.map((m) => (
                <Link
                  key={m.duongDan}
                  to={m.duongDan}
                  className="hover:bg-muted/50 flex items-start gap-3 rounded-lg border p-3 transition-colors"
                >
                  <div className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
                    <m.BieuTuong className="size-4" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{m.nhan}</span>
                      {m.chiQuanTri && !laQuanTri && (
                        <StatusChip sacThai="neutral">Chỉ xem</StatusChip>
                      )}
                    </div>
                    <span className="text-muted-foreground text-[13px] leading-relaxed">
                      {m.moTa}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
