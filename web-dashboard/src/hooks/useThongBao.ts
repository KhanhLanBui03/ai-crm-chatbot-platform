import { useEffect, useState } from 'react'

import { ketNoiThoiGianThuc } from '@/api/realtime/ketNoi'

/**
 * Thông báo cho nhân viên — hiện tại CHỈ gom khung `HANDOFF_REQUESTED` (AI chuyển hội thoại cho
 * người). Giữ trong state cục bộ của `AppShell`, sống theo phiên: đây là tín hiệu nhất thời
 * "có việc cần tiếp nhận", không phải dữ liệu nghiệp vụ lâu bền (nên KHÔNG vào `realtimeSlice`,
 * đúng triết lý "một dòng dữ liệu một chỗ chứa" của slice đó).
 *
 * Gọi MỘT lần ở `AppShell` (nơi socket được mở). Gọi nhiều nơi chỉ thêm người nghe chứ không mở
 * thêm socket, nhưng giữ một nguồn cho gọn.
 */
export interface ThongBao {
  eventId: string
  hoiThoaiId: string
  tenKhach: string
  lyDo: string
  luc: string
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
  const [ds, datDs] = useState<ThongBao[]>([])
  const [chuaDoc, datChuaDoc] = useState(0)

  useEffect(() => {
    return ketNoiThoiGianThuc.dangKy('HANDOFF_REQUESTED', (k) => {
      datDs((truoc) => {
        // Chống trùng: nối lại có thể phát lại khung cuối (ketNoi đã lọc theo eventId, đây là lớp hai).
        if (truoc.some((t) => t.eventId === k.eventId)) return truoc
        const moi: ThongBao = {
          eventId: k.eventId,
          hoiThoaiId: k.conversationId,
          tenKhach: k.conversation.contactName ?? 'Khách chưa để lại tên',
          lyDo: NHAN_LY_DO[k.reason] ?? 'Cần nhân viên tiếp nhận',
          luc: k.occurredAt,
        }
        return [moi, ...truoc].slice(0, TOI_DA)
      })
      datChuaDoc((n) => n + 1)
    })
  }, [])

  return { ds, chuaDoc, danhDauDaDoc: () => datChuaDoc(0) }
}
