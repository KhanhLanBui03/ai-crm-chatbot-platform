import type { SacThai } from '@/src/constants/theme'
import type {
  CheDoPhanCong,
  GiongDieuAi,
  KetQuaHoatDong,
  KenhChinh,
  LoaiHoatDong,
  LoaiKenh,
  LoaiKhoangTrong,
  LoaiSuKienAnToan,
  LyDoChuyenGiao,
  LyDoDanhGia,
  LyDoLoaiLead,
  LyDoThuaDeal,
  LyDoTuChoi,
  MaVaiTro,
  MucDo,
  MucNghiemTrong,
  MucNghiemTrongKiemToan,
  NhanhXuLyAi,
  TrangThaiCongViecNap,
  TrangThaiDeal,
  TrangThaiHoiThoai,
  TrangThaiLead,
  TrangThaiTaiLieu,
  TrangThaiYeuCauXoa,
} from '@/src/types/schema'

export const NHAN_TRANG_THAI_HOI_THOAI: Record<
  TrangThaiHoiThoai,
  { nhan: string; sacThai: SacThai }
> = {
  BOT_HANDLING: { nhan: 'Bot đang xử lý', sacThai: 'info' },
  PENDING_AGENT: { nhan: 'Chờ nhân viên', sacThai: 'warning' },
  AGENT_HANDLING: { nhan: 'Đang xử lý', sacThai: 'success' },
  RESOLVED: { nhan: 'Đã giải quyết', sacThai: 'success' },
  CLOSED: { nhan: 'Đã đóng', sacThai: 'neutral' },
}

export const NHAN_KENH: Record<LoaiKenh, string> = {
  WEB_WIDGET: 'Web Widget',
  ZALO: 'Zalo OA',
  FACEBOOK: 'Messenger',
}

export const NHAN_KENH_CHINH: Record<KenhChinh, string> = {
  ...NHAN_KENH,
  PHONE: 'Nhập tay',
}

export const NHAN_LY_DO_DANH_GIA: Record<LyDoDanhGia, string> = {
  WRONG_INFO: 'Thông tin sai',
  IRRELEVANT: 'Trả lời lạc đề',
  INCOMPLETE: 'Trả lời thiếu',
  BAD_TONE: 'Giọng điệu không phù hợp',
}

export const NHAN_LY_DO_CHUYEN_GIAO: Record<LyDoChuyenGiao, string> = {
  CUSTOMER_REQUEST: 'Khách yêu cầu gặp người',
  LOW_CONFIDENCE: 'Độ tin cậy thấp',
  NO_GROUNDING: 'Không tìm được căn cứ',
  NEGATIVE_SENTIMENT: 'Khách có dấu hiệu bức xúc',
  REPEATED_FAILURE: 'Trả lời hỏng nhiều lần liên tiếp',
  WRITE_TOOL_APPROVAL: 'Cần người duyệt công cụ ghi',
  QUOTA_EXCEEDED: 'Chạm hạn mức hội thoại',
  LLM_ERROR: 'Lỗi mô hình ngôn ngữ',
}

export const NHAN_TRANG_THAI_LEAD: Record<TrangThaiLead, { nhan: string; sacThai: SacThai }> = {
  NEW: { nhan: 'Mới', sacThai: 'info' },
  CONTACTED: { nhan: 'Đã liên hệ', sacThai: 'neutral' },
  QUALIFIED: { nhan: 'Đủ tiềm năng', sacThai: 'success' },
  CONVERTED: { nhan: 'Đã chuyển Deal', sacThai: 'success' },
  DISQUALIFIED: { nhan: 'Đã loại', sacThai: 'neutral' },
}

export const NUT_CHUYEN_LEAD: Record<TrangThaiLead, string> = {
  NEW: 'Mở lại',
  CONTACTED: 'Đã liên hệ',
  QUALIFIED: 'Đủ tiềm năng',
  CONVERTED: 'Chuyển thành Deal',
  DISQUALIFIED: 'Loại lead',
}

export const NHAN_LY_DO_LOAI_LEAD: Record<LyDoLoaiLead, string> = {
  NO_BUDGET: 'Không có ngân sách',
  NO_NEED: 'Không có nhu cầu thật',
  BOUGHT_ELSEWHERE: 'Đã mua bên khác',
  UNREACHABLE: 'Không liên lạc được',
  SPAM: 'Thông tin sai / spam',
  OTHER: 'Khác',
}

export const NHAN_TRANG_THAI_DEAL: Record<TrangThaiDeal, { nhan: string; sacThai: SacThai }> = {
  OPEN: { nhan: 'Đang mở', sacThai: 'info' },
  WON: { nhan: 'Thắng', sacThai: 'success' },
  LOST: { nhan: 'Thua', sacThai: 'neutral' },
}

export const NHAN_LY_DO_THUA_DEAL: Record<LyDoThuaDeal, string> = {
  PRICE: 'Giá cao hơn mong đợi',
  COMPETITOR: 'Chọn đối thủ',
  NO_BUDGET: 'Không có ngân sách',
  NO_DECISION: 'Khách hoãn / không quyết',
  UNREACHABLE: 'Mất liên lạc',
  OTHER: 'Khác',
}

export const NHAN_MUC_DO: Record<MucDo, string> = {
  LOW: 'Thấp',
  MEDIUM: 'Trung bình',
  HIGH: 'Cao',
}

export const NHAN_LOAI_HOAT_DONG: Record<LoaiHoatDong, string> = {
  CALL: 'Gọi điện',
  MEETING: 'Gặp mặt',
  QUOTE: 'Báo giá',
  EMAIL: 'Gửi thư',
  NOTE: 'Ghi chú',
}

export const NHAN_KET_QUA_HOAT_DONG: Record<KetQuaHoatDong, { nhan: string; sacThai: SacThai }> = {
  DONE: { nhan: 'Xong', sacThai: 'success' },
  NO_ANSWER: { nhan: 'Không nghe máy', sacThai: 'warning' },
  REFUSED: { nhan: 'Từ chối', sacThai: 'destructive' },
  NOT_INTERESTED: { nhan: 'Không quan tâm', sacThai: 'neutral' },
  RESCHEDULED: { nhan: 'Hẹn lại', sacThai: 'warning' },
}

export const NHAN_TRANG_THAI_TAI_LIEU: Record<TrangThaiTaiLieu, { nhan: string; sacThai: SacThai }> = {
  PENDING: { nhan: 'Chờ nạp', sacThai: 'neutral' },
  PROCESSING: { nhan: 'Đang nạp', sacThai: 'info' },
  READY: { nhan: 'Sẵn sàng', sacThai: 'success' },
  FAILED: { nhan: 'Lỗi nạp', sacThai: 'destructive' },
  ARCHIVED: { nhan: 'Đã lưu trữ', sacThai: 'neutral' },
}

export const NHAN_TRANG_THAI_NAP: Record<TrangThaiCongViecNap, { nhan: string; sacThai: SacThai }> = {
  QUEUED: { nhan: 'Đang chờ', sacThai: 'neutral' },
  EXTRACTING: { nhan: 'Trích xuất', sacThai: 'info' },
  CHUNKING: { nhan: 'Cắt đoạn', sacThai: 'info' },
  EMBEDDING: { nhan: 'Tạo vector', sacThai: 'info' },
  INDEXING: { nhan: 'Lập chỉ mục', sacThai: 'info' },
  DONE: { nhan: 'Hoàn tất', sacThai: 'success' },
  FAILED: { nhan: 'Thất bại', sacThai: 'destructive' },
  PAUSED: { nhan: 'Tạm dừng', sacThai: 'warning' },
}

export const NHAN_KHOANG_TRONG: Record<LoaiKhoangTrong, string> = {
  NOT_COVERED: 'Chưa có tài liệu',
  OUT_OF_SCOPE_DATA: 'Ngoài phạm vi dữ liệu',
  LOW_CONFIDENCE: 'Độ tin cậy thấp',
}

export const NHAN_NHANH_AI: Record<NhanhXuLyAi, string> = {
  SMALL_TALK: 'Chào hỏi',
  RAG: 'Hỏi đáp tri thức',
  TOOL_CALL: 'Gọi công cụ',
  CLARIFY: 'Hỏi làm rõ',
  HANDOFF: 'Chuyển người',
  SUMMARY: 'Tóm tắt',
  EXTRACTION: 'Trích xuất',
}

export const NHAN_LY_DO_TU_CHOI: Record<LyDoTuChoi, string> = {
  NOT_COVERED: 'Chưa có tài liệu',
  OUT_OF_SCOPE_DATA: 'Ngoài phạm vi',
  LOW_CONFIDENCE: 'Độ tin cậy thấp',
  SAFETY_PROBE: 'Thăm dò an toàn',
}

export const NHAN_MUC_NGHIEM_TRONG: Record<MucNghiemTrong | MucNghiemTrongKiemToan, { nhan: string; sacThai: SacThai }> = {
  INFO: { nhan: 'Thông tin', sacThai: 'info' },
  LOW: { nhan: 'Thấp', sacThai: 'neutral' },
  MEDIUM: { nhan: 'Trung bình', sacThai: 'warning' },
  WARNING: { nhan: 'Cảnh báo', sacThai: 'warning' },
  HIGH: { nhan: 'Cao', sacThai: 'destructive' },
  CRITICAL: { nhan: 'Nghiêm trọng', sacThai: 'destructive' },
}

export const NHAN_SU_KIEN_AN_TOAN: Record<LoaiSuKienAnToan, string> = {
  PROMPT_INJECTION_INPUT: 'Tiêm lệnh từ đầu vào',
  PROMPT_INJECTION_TOOL_RESULT: 'Tiêm lệnh qua công cụ',
  PROMPT_INJECTION_DOCUMENT: 'Tiêm lệnh trong tài liệu',
  CROSS_TENANT_PROBE: 'Thăm dò chéo doanh nghiệp',
  INTERNAL_DATA_PROBE: 'Thăm dò dữ liệu nội bộ',
  TOOL_CALL_BLOCKED: 'Chặn gọi công cụ',
}

export const NHAN_TRANG_THAI_XOA: Record<TrangThaiYeuCauXoa, { nhan: string; sacThai: SacThai }> = {
  PENDING: { nhan: 'Chờ xác minh / xử lý', sacThai: 'warning' },
  IN_PROGRESS: { nhan: 'Đang thực thi', sacThai: 'info' },
  COMPLETED: { nhan: 'Đã hoàn tất', sacThai: 'success' },
  PARTIALLY_FAILED: { nhan: 'Lỗi một phần', sacThai: 'destructive' },
}

export const NHAN_VAI_TRO: Record<MaVaiTro, string> = {
  PLATFORM_ADMIN: 'Quản trị nền tảng',
  TENANT_ADMIN: 'Quản trị doanh nghiệp',
  AGENT: 'Nhân viên CSKH',
}

export const NHAN_GIONG_DIEU_AI: Record<GiongDieuAi, string> = {
  PROFESSIONAL: 'Chuyên nghiệp',
  FRIENDLY: 'Thân thiện',
  CONCISE: 'Ngắn gọn',
}

export const NHAN_CHE_DO_PHAN_CONG: Record<CheDoPhanCong, string> = {
  ROUND_ROBIN: 'Xoay vòng đều',
  LEAST_BUSY: 'Ít việc nhất',
  MANUAL: 'Thủ công (hàng chờ)',
}

export const tienVnd = (v: number | null | undefined): string =>
  v == null ? '—' : `${new Intl.NumberFormat('vi-VN').format(Math.round(v))} ₫`

/** Số nguyên có dấu phân nhóm. `null`/`undefined` nghĩa là CHƯA ĐO, hiện gạch ngang. */
export const soNguyen = (v: number | null | undefined): string =>
  v == null ? '—' : new Intl.NumberFormat('vi-VN').format(Math.round(v))

/** Tỉ lệ 0–1 thành phần trăm. `null` nghĩa là chưa đủ dữ liệu để tính, KHÔNG phải 0%. */
export const phanTram = (v: number | null | undefined, soLe = 1): string =>
  v == null ? '—' : `${(v * 100).toFixed(soLe)}%`

/** Rút gọn số lớn cho nhãn biểu đồ: 1.2K, 3.4M. */
export const soGon = (v: number | null | undefined): string => {
  if (v == null) return '—'
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(1)}K`
  return String(Math.round(v))
}
