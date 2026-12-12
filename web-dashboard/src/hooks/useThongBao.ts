import { useEffect, useRef, useState } from 'react'

import { ketNoiThoiGianThuc } from '@/api/realtime/ketNoi'
import { useAppSelector } from '@/app/store/hooks'

/**
 * Thông báo cho nhân viên — gom hai nguồn ĐẨY TOÀN TENANT (không phải tin đẩy theo-hội-thoại):
 *   1. `HANDOFF_REQUESTED` — AI chuyển một hội thoại cho người.
 *   2. `CONVERSATION_UPDATED` có `unreadCount` tăng — khách vừa nhắn tin mới cho doanh nghiệp.
 *
 * Vì sao KHÔNG dùng `MESSAGE_CREATED`: khung đó server chỉ đẩy cho phiên đang MỞ đúng hội thoại
 * ({@code RealtimeInboxPublisher.phatTinNhanMoi}), nên nhân viên chưa mở hội thoại sẽ không nhận —
 * vô dụng cho chuông. `CONVERSATION_UPDATED` và `HANDOFF_REQUESTED` mới đẩy cho cả tenant.
 *
 * Giữ trong state cục bộ của `AppShell`, sống theo phiên: tín hiệu nhất thời "có việc cần xem",
 * không phải dữ liệu nghiệp vụ lâu bền (nên KHÔNG vào `realtimeSlice`).
 *
 * Gọi MỘT lần ở `AppShell` (nơi socket được mở). Gọi nhiều nơi chỉ thêm người nghe chứ không mở
 * thêm socket, nhưng giữ một nguồn cho gọn.
 */
export interface ThongBao {
  eventId: string
  hoiThoaiId: string
  duongDan?: string
  tenKhach: string
  lyDo: string
  luc: string
  loai: 'chuyen-giao' | 'tin-moi' | 'phan-cong' | 'giao-lead' | 'giao-deal' | 'giao-ticket'
}

/** Vì sao AI chuyển giao — câu ngắn cho nhân viên đọc lướt. Khớp lý do máy chủ phát (WidgetService). */
const NHAN_LY_DO: Record<string, string> = {
  CUSTOMER_REQUEST: 'Khách xin gặp nhân viên',
  NO_GROUNDING: 'AI chưa đủ căn cứ để trả lời',
  QUOTA_EXCEEDED: 'Đã hết lượt trả lời tự động',
  LLM_ERROR: 'Trợ lý AI gặp lỗi',
}

const TOI_DA = 20

export function useThongBao() {
  const nguoiDungId = useAppSelector((s) => s.auth.nguoiDung?.id)
  const [ds, datDs] = useState<ThongBao[]>([])
  const [chuaDoc, datChuaDoc] = useState(0)

  // Mốc tin cuối đã biết của từng hội thoại: chỉ báo khi tin MỚI đến (lastMessageAt tiến lên),
  // không báo lại khi CONVERSATION_UPDATED bắn vì đổi trạng thái/phân công mà tin chưa đổi.
  const tinCuoiDaBiet = useRef<Map<string, string>>(new Map())

  useEffect(() => {
    const them = (moi: ThongBao) => {
      datDs((truoc) => {
        // Chống trùng theo eventId: nối lại có thể phát lại khung cuối (ketNoi đã lọc lớp một).
        if (truoc.some((t) => t.eventId === moi.eventId)) return truoc
        return [moi, ...truoc].slice(0, TOI_DA)
      })
      datChuaDoc((n) => n + 1)
    }

    const boChuyenGiao = ketNoiThoiGianThuc.dangKy('HANDOFF_REQUESTED', (k) => {
      them({
        eventId: k.eventId,
        hoiThoaiId: k.conversationId,
        tenKhach: k.conversation.contactName ?? 'Khách chưa để lại tên',
        lyDo: NHAN_LY_DO[k.reason] ?? 'Cần nhân viên tiếp nhận',
        luc: k.occurredAt,
        loai: 'chuyen-giao',
      })
    })

    const boTinMoi = ketNoiThoiGianThuc.dangKy('CONVERSATION_UPDATED', (k) => {
      const ht = k.conversation
      const truocDo = tinCuoiDaBiet.current.get(ht.id)
      tinCuoiDaBiet.current.set(ht.id, ht.lastMessageAt)

      const laTinMoi =
        ht.unreadCount > 0 && (truocDo === undefined || ht.lastMessageAt > truocDo)

      if (laTinMoi) {
        them({
          eventId: k.eventId,
          hoiThoaiId: ht.id,
          tenKhach: ht.contactName ?? 'Khách chưa để lại tên',
          lyDo: ht.lastMessagePreview?.trim() || 'Khách vừa gửi tin nhắn mới',
          luc: k.occurredAt,
          loai: 'tin-moi',
        })
      }
    })

    const boGiaoViec = ketNoiThoiGianThuc.dangKy('WORK_ASSIGNED', (k) => {
      if (!nguoiDungId || k.targetUserId !== nguoiDungId) return
      const duongDan =
        k.kind === 'CONVERSATION'
          ? undefined
          : k.kind === 'LEAD'
            ? `/ban-hang/co-hoi-tiem-nang/${k.entityId}`
            : k.kind === 'DEAL'
              ? `/ban-hang/pheu/${k.entityId}`
              : '/ban-hang/ho-tro'
      const tenMacDinh =
        k.kind === 'CONVERSATION'
          ? 'Hội thoại mới'
          : k.kind === 'LEAD'
            ? 'Cơ hội tiềm năng mới'
            : k.kind === 'DEAL'
              ? 'Cơ hội bán hàng mới'
              : 'Phiếu hỗ trợ sau bán'
      const lyDo =
        k.kind === 'CONVERSATION'
          ? 'Bạn vừa được giao phụ trách hội thoại này'
          : k.kind === 'LEAD'
            ? 'Bạn vừa được giao phụ trách Lead này'
            : k.kind === 'DEAL'
              ? 'Bạn vừa được giao phụ trách Deal này'
              : 'Bạn vừa được giao xử lý phiếu hỗ trợ này'
      const loai =
        k.kind === 'CONVERSATION'
          ? 'phan-cong'
          : k.kind === 'LEAD'
            ? 'giao-lead'
            : k.kind === 'DEAL'
              ? 'giao-deal'
              : 'giao-ticket'
      them({
        eventId: k.eventId,
        hoiThoaiId: k.entityId,
        duongDan,
        tenKhach: k.title?.trim() || tenMacDinh,
        lyDo,
        luc: k.occurredAt,
        loai,
      })
    })

    return () => {
      boChuyenGiao()
      boTinMoi()
      boGiaoViec()
    }
  }, [nguoiDungId])

  return { ds, chuaDoc, danhDauDaDoc: () => datChuaDoc(0) }
}
