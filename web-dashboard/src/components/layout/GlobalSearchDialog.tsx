import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  Briefcase,
  CalendarCheck,
  Inbox,
  LayoutDashboard,
  Loader2,
  Settings,
  Target,
  User,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { useDanhSachKhachHangQuery } from '@/api/contacts'
import { useDanhSachHoiThoaiQuery } from '@/api/conversations'
import { useDanhSachLeadQuery } from '@/api/sales'
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'

interface MucDieuHuong {
  nhan: string
  tuKhoa: string
  duongDan: string
  BieuTuong: typeof Inbox
}

const DI_NHANH: MucDieuHuong[] = [
  { nhan: 'Hộp thư', tuKhoa: 'hop thu tin nhan inbox', duongDan: '/hop-thu', BieuTuong: Inbox },
  { nhan: 'Tổng quan', tuKhoa: 'tong quan dashboard bao cao', duongDan: '/tong-quan', BieuTuong: LayoutDashboard },
  { nhan: 'Khách hàng', tuKhoa: 'khach hang ho so contact', duongDan: '/khach-hang', BieuTuong: User },
  { nhan: 'Cơ hội tiềm năng (Lead)', tuKhoa: 'co hoi tiem nang lead cham diem', duongDan: '/ban-hang/co-hoi-tiem-nang', BieuTuong: Target },
  { nhan: 'Phễu bán hàng (Deal)', tuKhoa: 'pheu ban hang deal kanban', duongDan: '/ban-hang/pheu', BieuTuong: Briefcase },
  { nhan: 'Hoạt động & Nhắc việc', tuKhoa: 'hoat dong nhac viec lich hen', duongDan: '/ban-hang/hoat-dong', BieuTuong: CalendarCheck },
  { nhan: 'Phễu chuyển đổi', tuKhoa: 'pheu chuyen doi ly do thua phan tich', duongDan: '/phan-tich/pheu', BieuTuong: BarChart3 },
  { nhan: 'Kho tri thức', tuKhoa: 'kho tri thuc tai lieu rag', duongDan: '/tri-thuc', BieuTuong: BookOpen },
  { nhan: 'Hiệu quả tác tử AI', tuKhoa: 'hieu qua tac tu ai phan tich', duongDan: '/phan-tich/hieu-qua-ai', BieuTuong: Bot },
  { nhan: 'Cài đặt', tuKhoa: 'cai dat widget kenh nguoi dung', duongDan: '/cai-dat', BieuTuong: Settings },
]

function boDau(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

export function GlobalSearchDialog({
  mo,
  onDoiMo,
}: {
  mo: boolean
  onDoiMo: (mo: boolean) => void
}) {
  const dieuHuong = useNavigate()
  const [tuKhoa, datTuKhoa] = useState('')
  const [tuKhoaTim, datTuKhoaTim] = useState('')

  useEffect(() => {
    const khiNhanPhim = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        onDoiMo(!mo)
      }
    }
    window.addEventListener('keydown', khiNhanPhim)
    return () => window.removeEventListener('keydown', khiNhanPhim)
  }, [mo, onDoiMo])

  useEffect(() => {
    if (!mo) {
      datTuKhoa('')
      datTuKhoaTim('')
      return
    }
    const trimmed = tuKhoa.trim()
    if (!trimmed) {
      datTuKhoaTim('')
      return
    }
    const timer = window.setTimeout(() => datTuKhoaTim(trimmed), 220)
    return () => window.clearTimeout(timer)
  }, [mo, tuKhoa])

  const boQuaTim = !mo || tuKhoaTim.length < 1
  const khachHangQuery = useDanhSachKhachHangQuery(
    { tuKhoa: tuKhoaTim, trang: 0 },
    { skip: boQuaTim },
  )
  const hoiThoaiQuery = useDanhSachHoiThoaiQuery(
    { phamVi: 'all', tuKhoa: tuKhoaTim, trang: 0 },
    { skip: boQuaTim },
  )
  const leadQuery = useDanhSachLeadQuery(
    { tuKhoa: tuKhoaTim, trang: 0 },
    { skip: boQuaTim },
  )

  const dsKhach = useMemo(
    () => (tuKhoaTim ? (khachHangQuery.data?.items ?? []).slice(0, 5) : []),
    [khachHangQuery.data, tuKhoaTim],
  )
  const dsHoiThoai = useMemo(
    () => (tuKhoaTim ? (hoiThoaiQuery.data?.items ?? []).slice(0, 5) : []),
    [hoiThoaiQuery.data, tuKhoaTim],
  )
  const dsLead = useMemo(
    () => (tuKhoaTim ? (leadQuery.data?.items ?? []).slice(0, 5) : []),
    [leadQuery.data, tuKhoaTim],
  )

  const dsTrang = useMemo(() => {
    const q = boDau(tuKhoa)
    if (!q) return DI_NHANH
    return DI_NHANH.filter(
      (m) => boDau(m.nhan).includes(q) || boDau(m.tuKhoa).includes(q),
    )
  }, [tuKhoa])

  const dangTim =
    !boQuaTim &&
    (khachHangQuery.isFetching || hoiThoaiQuery.isFetching || leadQuery.isFetching)
  const khongCoKetQua =
    !dangTim &&
    tuKhoaTim.length > 0 &&
    dsKhach.length === 0 &&
    dsHoiThoai.length === 0 &&
    dsLead.length === 0 &&
    dsTrang.length === 0

  function chon(duongDan: string) {
    onDoiMo(false)
    dieuHuong(duongDan)
  }

  return (
    <CommandDialog
      open={mo}
      onOpenChange={onDoiMo}
      title="Tìm kiếm nhanh"
      description="Tìm khách hàng, hội thoại, cơ hội tiềm năng hoặc đi nhanh tới trang"
      className="sm:max-w-xl"
    >
      <Command shouldFilter={false}>
        <CommandInput
          placeholder="Nhập tên, số điện thoại khách hàng hoặc nội dung hội thoại…"
          value={tuKhoa}
          onValueChange={datTuKhoa}
        />
        <CommandList className="max-h-96">
          {dangTim && (
            <div className="text-muted-foreground flex items-center gap-2 px-3 py-2 text-xs">
              <Loader2 className="size-3.5 animate-spin" />
              <span>Đang tìm kiếm dữ liệu…</span>
            </div>
          )}

          {khongCoKetQua && <CommandEmpty>Không tìm thấy kết quả phù hợp.</CommandEmpty>}

          {dsKhach.length > 0 && (
            <CommandGroup heading="Khách hàng">
              {dsKhach.map((c) => (
                <CommandItem
                  key={`kh-${c.id}`}
                  value={`kh-${c.id}`}
                  onSelect={() => chon(`/khach-hang/${c.id}`)}
                >
                  <User className="text-muted-foreground" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">
                      {c.fullName ?? 'Khách chưa để lại tên'}
                    </span>
                    <span className="text-muted-foreground truncate text-xs">
                      {[c.phone, c.email].filter(Boolean).join(' · ') || 'Chưa có SĐT / Email'}
                    </span>
                  </div>
                  <ArrowRight className="text-muted-foreground size-3.5 opacity-60" />
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {dsHoiThoai.length > 0 && (
            <CommandGroup heading="Hội thoại">
              {dsHoiThoai.map((h) => (
                <CommandItem
                  key={`ht-${h.id}`}
                  value={`ht-${h.id}`}
                  onSelect={() => chon(`/hop-thu?c=${h.id}`)}
                >
                  <Inbox className="text-muted-foreground" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">
                      {h.contactName ?? 'Khách vãng lai'}
                    </span>
                    <span className="text-muted-foreground truncate text-xs">
                      {h.lastMessagePreview || 'Chưa có tin nhắn'}
                    </span>
                  </div>
                  <ArrowRight className="text-muted-foreground size-3.5 opacity-60" />
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {dsLead.length > 0 && (
            <CommandGroup heading="Cơ hội tiềm năng">
              {dsLead.map((l) => (
                <CommandItem
                  key={`lead-${l.id}`}
                  value={`lead-${l.id}`}
                  onSelect={() => chon(`/ban-hang/co-hoi-tiem-nang/${l.id}`)}
                >
                  <Target className="text-muted-foreground" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{l.contactName}</span>
                    <span className="text-muted-foreground truncate text-xs">
                      {[
                        l.interestedProduct,
                        l.currentScore != null ? `${l.currentScore} điểm` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Cơ hội tiềm năng'}
                    </span>
                  </div>
                  <ArrowRight className="text-muted-foreground size-3.5 opacity-60" />
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {(dsKhach.length > 0 || dsHoiThoai.length > 0 || dsLead.length > 0) &&
            dsTrang.length > 0 && <CommandSeparator />}

          {dsTrang.length > 0 && (
            <CommandGroup heading="Đi nhanh tới trang">
              {dsTrang.map((m) => (
                <CommandItem
                  key={`trang-${m.duongDan}`}
                  value={`trang-${m.duongDan}`}
                  onSelect={() => chon(m.duongDan)}
                >
                  <m.BieuTuong className="text-muted-foreground" />
                  <span className="flex-1 truncate">{m.nhan}</span>
                  <ArrowRight className="text-muted-foreground size-3.5 opacity-60" />
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
