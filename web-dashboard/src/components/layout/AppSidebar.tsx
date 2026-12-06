import { useEffect, useState } from 'react'
import {
  BarChart3,
  BookOpen,
  Building2,
  ChevronDown,
  Inbox,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  User,
  Users,
} from 'lucide-react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { useDangXuatMutation } from '@/api/auth'
import { dangXuat } from '@/app/store/authSlice'
import { useAppDispatch, useAppSelector } from '@/app/store/hooks'
import { useDanhSachGoiCongCuQuery } from '@/api/ai-agent'
import { useSoHoiThoaiChoQuery } from '@/api/conversations'
import { useHanMucHienTaiQuery } from '@/api/platform'
import { useSoViecCuaToiQuery } from '@/api/sales'
import { XacNhanDangXuatDialog } from '@/components/layout/XacNhanDangXuatDialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Progress } from '@/components/ui/progress'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarSeparator,
} from '@/components/ui/sidebar'
import { cn } from '@/utils/cn'
import { chuCaiDau, vietTatDoanhNghiep } from '@/utils/ten'

/**
 * Tám mục điều hướng phủ hết 58 màn hình — xem artboard "Khung ứng dụng" ở canvas
 * Hệ thống thiết kế. Quản trị hệ thống (A04) nằm ở khu riêng, đăng nhập riêng.
 */
const MUC_CHINH = [
  { duongDan: '/tong-quan', nhan: 'Tổng quan', BieuTuong: LayoutDashboard },
  { duongDan: '/hop-thu', nhan: 'Hộp thư', BieuTuong: Inbox },
  { duongDan: '/khach-hang', nhan: 'Khách hàng', BieuTuong: Users },
] as const

/**
 * SCR006 — chỉ hiện với người quản trị doanh nghiệp.
 *
 * Nhân viên vào cũng đọc được đúng bộ số ấy ở "Tổng quan" (SCR048); mục này tồn tại vì người
 * quản trị cần một trang mở đầu ngày ưu tiên việc phải xử lý, không phải vì họ được xem thêm gì.
 */
const MUC_QUAN_TRI = {
  duongDan: '/quan-tri',
  nhan: 'Bảng điều khiển quản trị',
  BieuTuong: ShieldCheck,
} as const

const MUC_BAN_HANG = [
  { duongDan: '/ban-hang/co-hoi-tiem-nang', nhan: 'Cơ hội tiềm năng' },
  { duongDan: '/ban-hang/pheu', nhan: 'Phễu bán hàng' },
  { duongDan: '/ban-hang/hoat-dong', nhan: 'Hoạt động' },
] as const

/*
 * Bốn mục đã gỡ khỏi hai nhóm dưới đây, màn vẫn còn trong `router.tsx`.
 *
 * Cả bốn gọi những đường dẫn có khai trong `docs/openapi/dashboard-api.yaml` nhưng java-core
 * chưa hiện thực; gateway đẩy mọi `/api/v1/**` sang java-core nên chúng trả 404:
 *
 *   /tri-thuc/tim-thu       → GET  /api/v1/knowledge/search
 *   /tac-tu-ai/goi-cong-cu  → GET  /api/v1/tool-calls      (UC021, hoãn sau đồ án)
 *   /tac-tu-ai/mcp          → GET  /api/v1/mcp-servers     (UC028, hoãn sau đồ án)
 *   /tac-tu-ai/cong-cu      → GET  /api/v1/tools           (UC024, hoãn sau đồ án)
 *
 * Ba mục MCP nằm ngoài phạm vi đồ án theo CLAUDE.md gốc. "Tìm thử" thì trong phạm vi nhưng
 * chưa có endpoint ở cả java-core lẫn ai-service.
 *
 * Giữ lối vào trong thực đơn cho một màn luôn báo lỗi là nói với người dùng rằng hệ thống hỏng,
 * trong khi thật ra nhóm chủ động chưa làm. Phạm vi đã cắt thì thực đơn phải phản ánh đúng.
 * Có endpoint rồi thì thêm dòng tương ứng trở lại là màn chạy ngay.
 */
const MUC_TRI_THUC = [
  { duongDan: '/tri-thuc', nhan: 'Tài liệu' },
  { duongDan: '/tri-thuc/tien-do', nhan: 'Tiến độ nạp' },
  { duongDan: '/tri-thuc/khoang-trong', nhan: 'Khoảng trống' },
] as const

const MUC_TAC_TU = [{ duongDan: '/tac-tu-ai/luot-xu-ly', nhan: 'Lượt xử lý' }] as const

/**
 * Kiểm toán gom riêng chứ không nhét vào Cài đặt.
 *
 * Đây là phần Nghị định 13/2023/NĐ-CP của hệ thống: nhật ký không sửa được và quyền xoá dữ liệu
 * cá nhân là nghĩa vụ pháp lý, không phải một tuỳ chọn cấu hình.
 */
const MUC_KIEM_TOAN = [
  { duongDan: '/kiem-toan/nhat-ky', nhan: 'Nhật ký kiểm toán' },
  { duongDan: '/kiem-toan/canh-bao-an-toan', nhan: 'Cảnh báo an toàn' },
  { duongDan: '/kiem-toan/yeu-cau-xoa', nhan: 'Yêu cầu xoá dữ liệu' },
  { duongDan: '/kiem-toan/xem-truoc-xoa', nhan: 'Xem trước phạm vi xoá' },
] as const

const MUC_PHAN_TICH = [
  { duongDan: '/phan-tich/hoi-thoai', nhan: 'Hội thoại theo ngày' },
  { duongDan: '/phan-tich/pheu', nhan: 'Phễu chuyển đổi' },
  { duongDan: '/phan-tich/chu-de', nhan: 'Chủ đề hội thoại' },
  { duongDan: '/phan-tich/hieu-qua-ai', nhan: 'Hiệu quả tác tử AI' },
] as const

const KHOA_NHOM_MO = 'crm-sidebar-nhom-mo'

function docNhomMo(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(KHOA_NHOM_MO) ?? '{}') as Record<string, boolean>
  } catch {
    return {}
  }
}

function luuNhomMo(v: Record<string, boolean>): void {
  try {
    localStorage.setItem(KHOA_NHOM_MO, JSON.stringify(v))
  } catch {
    /* chế độ riêng tư chặn localStorage — vẫn dùng được, chỉ không nhớ */
  }
}

export function AppSidebar() {
  const nguoiDung = useAppSelector((s) => s.auth.nguoiDung)
  const viTri = useLocation()
  const dieuHuong = useNavigate()
  const dispatch = useAppDispatch()
  const [hienXacNhan, datHienXacNhan] = useState(false)
  const [guiDangXuat, { isLoading: dangDangXuat }] = useDangXuatMutation()

  async function xuLyDangXuat() {
    try {
      await guiDangXuat().unwrap()
    } catch {
      // Kể cả máy chủ lỗi thì phía client vẫn phải xóa phiên
    } finally {
      dispatch(dangXuat())
      toast.success('Đã đăng xuất thành công')
      dieuHuong('/dang-nhap', { replace: true })
    }
  }

  const moBanHang = viTri.pathname.startsWith('/ban-hang')
  const moPhanTich = viTri.pathname.startsWith('/phan-tich')
  const moTriThuc = viTri.pathname.startsWith('/tri-thuc')
  const moTacTu = viTri.pathname.startsWith('/tac-tu-ai')
  const moKiemToan = viTri.pathname.startsWith('/kiem-toan')

  /**
   * Nhóm con thu gọn được. Chưa từng bấm thì chỉ mở nhóm chứa trang đang xem; đã bấm thì theo lựa chọn
   * (nhớ qua lần tải sau). Đi tới một trang thuộc nhóm đang đóng thì tự mở nhóm đó — không để trang đang
   * xem bị giấu trong nhóm đã thu gọn.
   */
  const [nhomMo, datNhomMo] = useState<Record<string, boolean>>(docNhomMo)
  const laMo = (khoa: string, dangO: boolean) => nhomMo[khoa] ?? dangO
  const doiNhom = (khoa: string, dangO: boolean) =>
    datNhomMo((cu) => {
      const moi = { ...cu, [khoa]: !(cu[khoa] ?? dangO) }
      luuNhomMo(moi)
      return moi
    })
  const dangOTrongNhom: Record<string, boolean> = {
    'ban-hang': moBanHang,
    'tri-thuc': moTriThuc,
    'tac-tu-ai': moTacTu,
    'phan-tich': moPhanTich,
    'kiem-toan': moKiemToan,
  }
  const nhomCuaTrang = Object.keys(dangOTrongNhom).find((k) => dangOTrongNhom[k])
  useEffect(() => {
    if (nhomCuaTrang && nhomMo[nhomCuaTrang] === false) {
      datNhomMo((cu) => {
        const moi = { ...cu, [nhomCuaTrang]: true }
        luuNhomMo(moi)
        return moi
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nhomCuaTrang])

  // Số lời gọi công cụ đang chờ duyệt lấy thẳng từ cache RTK Query — cùng truy vấn với SCR035,
  // nên mở thanh bên không tốn thêm một lượt gọi mạng nào.
  // UC035 — việc quá hạn + hôm nay của tôi. Chưa có thông báo đẩy nên hỏi lại mỗi phút.
  const viec = useSoViecCuaToiQuery(undefined, { pollingInterval: 60_000 })
  const soViec = (viec.data?.overdue ?? 0) + (viec.data?.today ?? 0)
  // Hội thoại chờ nhân viên chưa ai nhận — trước đây là số cứng "12"
  const soCho = useSoHoiThoaiChoQuery(undefined, { pollingInterval: 30_000 }).data?.waiting ?? 0
  const soChoDuyet =
    useDanhSachGoiCongCuQuery({ trangThaiDuyet: 'PENDING' }).data?.totalItems ?? 0

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2.5 px-1 py-1 group-data-[collapsible=icon]:justify-center">
          <div className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-md text-sm font-semibold">
            {nguoiDung ? vietTatDoanhNghiep(nguoiDung.tenantName) : '—'}
          </div>
          <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm leading-tight font-semibold">
              {nguoiDung?.tenantName ?? 'Doanh nghiệp'}
            </span>
            <span className="text-muted-foreground truncate text-xs">
              Gói {nguoiDung?.planName ?? '—'}
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {MUC_CHINH.map(({ duongDan, nhan, BieuTuong }) => (
                <SidebarMenuItem key={duongDan}>
                  <SidebarMenuButton asChild isActive={viTri.pathname.startsWith(duongDan)}>
                    <NavLink to={duongDan}>
                      <BieuTuong />
                      <span>{nhan}</span>
                    </NavLink>
                  </SidebarMenuButton>
                  {duongDan === '/hop-thu' && soCho > 0 && (
                    <SidebarMenuBadge aria-label={`${soCho} hội thoại chờ nhận`}>{soCho}</SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
              ))}

              {nguoiDung?.roleCode === 'TENANT_ADMIN' && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={viTri.pathname.startsWith(MUC_QUAN_TRI.duongDan)}
                  >
                    <NavLink to={MUC_QUAN_TRI.duongDan}>
                      <MUC_QUAN_TRI.BieuTuong />
                      <span>{MUC_QUAN_TRI.nhan}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}

              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={moBanHang}
                  aria-expanded={laMo('ban-hang', moBanHang)}
                  onClick={() => doiNhom('ban-hang', moBanHang)}
                >
                  <TrendingUp />
                  <span>Bán hàng</span>
                  <ChevronDown
                    className={cn('ml-auto transition-transform', !laMo('ban-hang', moBanHang) && '-rotate-90')}
                  />
                </SidebarMenuButton>
                {laMo('ban-hang', moBanHang) && (
                <SidebarMenuSub>
                  {MUC_BAN_HANG.map(({ duongDan, nhan }) => (
                    <SidebarMenuSubItem key={duongDan}>
                      <SidebarMenuSubButton asChild isActive={viTri.pathname === duongDan}>
                        <NavLink to={duongDan}>
                          <span>{nhan}</span>
                          {duongDan === '/ban-hang/hoat-dong' && soViec > 0 && (
                            <span
                              className="bg-destructive ml-auto rounded-full px-1.5 text-[11px] leading-4 text-white tabular-nums"
                              aria-label={`${soViec} việc cần làm`}
                            >
                              {soViec}
                            </span>
                          )}
                        </NavLink>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
                )}
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={moTriThuc}
                  aria-expanded={laMo('tri-thuc', moTriThuc)}
                  onClick={() => doiNhom('tri-thuc', moTriThuc)}
                >
                  <BookOpen />
                  <span>Tri thức</span>
                  <ChevronDown
                    className={cn('ml-auto transition-transform', !laMo('tri-thuc', moTriThuc) && '-rotate-90')}
                  />
                </SidebarMenuButton>
                {laMo('tri-thuc', moTriThuc) && (
                <SidebarMenuSub>
                  {MUC_TRI_THUC.map(({ duongDan, nhan }) => (
                    <SidebarMenuSubItem key={duongDan}>
                      <SidebarMenuSubButton asChild isActive={viTri.pathname === duongDan}>
                        <NavLink to={duongDan}>{nhan}</NavLink>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
                )}
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={moTacTu}
                  aria-expanded={laMo('tac-tu-ai', moTacTu)}
                  onClick={() => doiNhom('tac-tu-ai', moTacTu)}
                >
                  <Sparkles />
                  <span>Tác tử AI</span>
                  <ChevronDown
                    className={cn('ml-auto transition-transform', !laMo('tac-tu-ai', moTacTu) && '-rotate-90', soChoDuyet > 0 && 'mr-6')}
                  />
                </SidebarMenuButton>
                {/* Huy hiệu là số lời gọi công cụ đang chờ duyệt — tác tử dừng lại tới khi có người bấm */}
                {soChoDuyet > 0 && <SidebarMenuBadge>{soChoDuyet}</SidebarMenuBadge>}
                {laMo('tac-tu-ai', moTacTu) && (
                <SidebarMenuSub>
                  {MUC_TAC_TU.map(({ duongDan, nhan }) => (
                    <SidebarMenuSubItem key={duongDan}>
                      <SidebarMenuSubButton asChild isActive={viTri.pathname === duongDan}>
                        <NavLink to={duongDan}>{nhan}</NavLink>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
                )}
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={moPhanTich}
                  aria-expanded={laMo('phan-tich', moPhanTich)}
                  onClick={() => doiNhom('phan-tich', moPhanTich)}
                >
                  <BarChart3 />
                  <span>Phân tích</span>
                  <ChevronDown
                    className={cn('ml-auto transition-transform', !laMo('phan-tich', moPhanTich) && '-rotate-90')}
                  />
                </SidebarMenuButton>
                {laMo('phan-tich', moPhanTich) && (
                <SidebarMenuSub>
                  {MUC_PHAN_TICH.map(({ duongDan, nhan }) => (
                    <SidebarMenuSubItem key={duongDan}>
                      <SidebarMenuSubButton asChild isActive={viTri.pathname === duongDan}>
                        <NavLink to={duongDan}>{nhan}</NavLink>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
                )}
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={moKiemToan}
                  aria-expanded={laMo('kiem-toan', moKiemToan)}
                  onClick={() => doiNhom('kiem-toan', moKiemToan)}
                >
                  <ScrollText />
                  <span>Kiểm toán</span>
                  <ChevronDown
                    className={cn('ml-auto transition-transform', !laMo('kiem-toan', moKiemToan) && '-rotate-90')}
                  />
                </SidebarMenuButton>
                {laMo('kiem-toan', moKiemToan) && (
                <SidebarMenuSub>
                  {MUC_KIEM_TOAN.map(({ duongDan, nhan }) => (
                    <SidebarMenuSubItem key={duongDan}>
                      <SidebarMenuSubButton asChild isActive={viTri.pathname === duongDan}>
                        <NavLink to={duongDan}>{nhan}</NavLink>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
                )}
              </SidebarMenuItem>

              <SidebarSeparator />

              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={viTri.pathname.startsWith('/cai-dat')}>
                  <NavLink to="/cai-dat">
                    <Settings />
                    <span>Cài đặt</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        {/* Hạn mức là nhắc thường trực — UC006 chặn trả lời tự động khi chạm trần */}
        <TheHanMucHoiThoai />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="hover:bg-accent/50 flex w-full items-center gap-2 rounded-lg p-2 text-left transition-colors cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-1"
            >
              <div className="bg-secondary text-secondary-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-medium">
                {nguoiDung ? chuCaiDau(nguoiDung.fullName) : '—'}
              </div>
              <div className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
                <span className="truncate text-[13px] leading-tight font-medium">
                  {nguoiDung?.fullName ?? 'Chưa đăng nhập'}
                </span>
                <span className="text-muted-foreground text-xs">
                  {nguoiDung?.roleCode === 'TENANT_ADMIN' ? 'Quản trị viên' : 'Nhân viên'}
                </span>
              </div>
              <ChevronDown className="text-muted-foreground size-3.5 shrink-0 group-data-[collapsible=icon]:hidden" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-56 mb-1">
            <DropdownMenuLabel className="flex flex-col gap-0.5">
              <span className="font-semibold text-foreground text-sm truncate">{nguoiDung?.fullName}</span>
              <span className="text-xs text-muted-foreground font-normal truncate">{nguoiDung?.email}</span>
              {nguoiDung?.tenantName && (
                <span className="text-[11px] text-primary/80 font-medium truncate mt-0.5">{nguoiDung.tenantName}</span>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => dieuHuong('/cai-dat/nguoi-dung')}>
              <User className="mr-2 size-4" />
              <span>Hồ sơ cá nhân</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => dieuHuong('/cai-dat/doanh-nghiep')}>
              <Building2 className="mr-2 size-4" />
              <span>Hồ sơ doanh nghiệp</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => dieuHuong('/cai-dat')}>
              <Settings className="mr-2 size-4" />
              <span>Cài đặt</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => datHienXacNhan(true)}
              className="cursor-pointer"
            >
              <LogOut className="mr-2 size-4" />
              <span>Đăng xuất</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <XacNhanDangXuatDialog
          open={hienXacNhan}
          onOpenChange={datHienXacNhan}
          onConfirm={xuLyDangXuat}
          isLoading={dangDangXuat}
        />
      </SidebarFooter>
    </Sidebar>
  )
}

const soVi = (v: number) => new Intl.NumberFormat('vi-VN').format(v)

/**
 * Số THẬT của chu kỳ từ `GET /api/v1/usage` (UC006). Trước đây là hằng số viết cứng "1.842/2.000" — hiện
 * cùng một con số cho mọi doanh nghiệp. Chưa tải xong hoặc lỗi thì ẩn, không hiện số đoán.
 */
function TheHanMucHoiThoai() {
  const { data } = useHanMucHienTaiQuery()
  const hoiThoai = data?.conversations
  if (!hoiThoai) return null
  const phanTram = hoiThoai.quota > 0 ? Math.min(100, (hoiThoai.used / hoiThoai.quota) * 100) : 0
  const con = Math.max(0, hoiThoai.quota - hoiThoai.used)
  return (
    <div className="bg-card ring-foreground/10 flex flex-col gap-2 rounded-lg p-3 ring-1 group-data-[collapsible=icon]:hidden">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-medium">Hạn mức hội thoại</span>
        <span className="text-muted-foreground text-xs tabular-nums">
          {soVi(hoiThoai.used)}/{soVi(hoiThoai.quota)}
        </span>
      </div>
      <Progress value={phanTram} className="h-1.5" />
      <span className={cn('text-xs', phanTram >= 80 ? 'text-warning' : 'text-muted-foreground')}>
        {con > 0 ? `Còn ${soVi(con)} hội thoại trong chu kỳ này` : 'Đã hết — tác tử ngừng trả lời tự động'}
      </span>
    </div>
  )
}
