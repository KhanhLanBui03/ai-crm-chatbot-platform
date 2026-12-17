import { apiSlice } from '@/api/apiSlice'
import type { Page } from '@/types/api'

/**
 * Đơn hàng sau chốt Thắng và phiếu hỗ trợ sau bán (V147).
 *
 * Dùng chung nhãn cache `Deal` của module bán hàng: đơn sinh ra từ deal nên khi deal đổi giai đoạn
 * thì danh sách đơn cũng phải tải lại.
 */

export type TrangThaiDon = 'NEW' | 'PROCESSING' | 'DELIVERED' | 'COMPLETED' | 'CANCELED'
export type TrangThaiPhieu = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'
export type LoaiPhieu = 'AFTER_SALES' | 'WARRANTY' | 'RETURN' | 'COMPLAINT' | 'OTHER'
export type UuTienPhieu = 'LOW' | 'NORMAL' | 'HIGH'

export interface DonHang {
  id: string
  dealId: string
  contactId: string
  contactName: string
  orderCode: string
  title: string
  totalVnd: number
  status: TrangThaiDon
  ownerUserId: string | null
  ownerName: string | null
  note: string | null
  createdAt: string
  updatedAt: string
  /** Thời điểm gửi email xác nhận gần nhất; null nếu chưa từng gửi. */
  confirmationEmailSentAt: string | null
}

export interface HangMucDon {
  id: string
  productName: string
  quantity: number
  unitPriceVnd: number
  lineTotalVnd: number
  note: string | null
}

export interface PhieuHoTro {
  id: string
  orderId: string | null
  orderCode: string | null
  contactId: string
  contactName: string
  ticketCode: string
  ticketType: LoaiPhieu
  subject: string
  description: string | null
  status: TrangThaiPhieu
  priority: UuTienPhieu
  assigneeUserId: string | null
  assigneeName: string | null
  dueAt: string | null
  source: 'MANUAL' | 'AUTO'
  createdAt: string
  updatedAt: string
  resolvedAt: string | null
}

export interface ChiTietDon {
  order: DonHang
  items: HangMucDon[]
  tickets: PhieuHoTro[]
}

export interface BoLocDon {
  trang?: number
  trangThai?: TrangThaiDon
  tuKhoa?: string
}

export interface BoLocPhieu {
  trang?: number
  trangThai?: TrangThaiPhieu
  tuKhoa?: string
  orderId?: string
}

export interface TaoPhieu {
  orderId?: string | null
  contactId?: string | null
  ticketType: LoaiPhieu
  subject: string
  description?: string | null
  priority: UuTienPhieu
  assigneeUserId?: string | null
  dueAt?: string | null
}

export const afterSalesApi = apiSlice.injectEndpoints({
  endpoints: (build) => ({
    danhSachDonHang: build.query<Page<DonHang>, BoLocDon | void>({
      query: (bo) => ({
        url: '/api/v1/orders',
        params: {
          page: bo?.trang ?? 0,
          size: 20,
          ...(bo?.trangThai ? { status: bo.trangThai } : {}),
          ...(bo?.tuKhoa ? { q: bo.tuKhoa } : {}),
        },
      }),
      providesTags: [{ type: 'Deal', id: 'DON-HANG' }],
    }),

    chiTietDonHang: build.query<ChiTietDon, string>({
      query: (id) => ({ url: `/api/v1/orders/${id}` }),
      providesTags: (_kq, _loi, id) => [{ type: 'Deal', id: `DON-${id}` }],
    }),

    capNhatDonHang: build.mutation<ChiTietDon, { id: string; status?: TrangThaiDon; note?: string | null }>({
      query: ({ id, ...body }) => ({ url: `/api/v1/orders/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_kq, _loi, { id }) => [
        { type: 'Deal', id: 'DON-HANG' },
        { type: 'Deal', id: `DON-${id}` },
      ],
    }),

    danhSachPhieuHoTro: build.query<Page<PhieuHoTro>, BoLocPhieu | void>({
      query: (bo) => ({
        url: '/api/v1/tickets',
        params: {
          page: bo?.trang ?? 0,
          size: 20,
          ...(bo?.trangThai ? { status: bo.trangThai } : {}),
          ...(bo?.tuKhoa ? { q: bo.tuKhoa } : {}),
          ...(bo?.orderId ? { orderId: bo.orderId } : {}),
        },
      }),
      providesTags: [{ type: 'Deal', id: 'PHIEU-HO-TRO' }],
    }),

    taoPhieuHoTro: build.mutation<PhieuHoTro, TaoPhieu>({
      query: (body) => ({ url: '/api/v1/tickets', method: 'POST', body }),
      invalidatesTags: [{ type: 'Deal', id: 'PHIEU-HO-TRO' }, { type: 'Deal', id: 'DON-HANG' }],
    }),

    capNhatPhieuHoTro: build.mutation<
      PhieuHoTro,
      { id: string; status?: TrangThaiPhieu; priority?: UuTienPhieu; assigneeUserId?: string | null; clearAssignee?: boolean }
    >({
      query: ({ id, ...body }) => ({ url: `/api/v1/tickets/${id}`, method: 'PATCH', body }),
      invalidatesTags: [{ type: 'Deal', id: 'PHIEU-HO-TRO' }, { type: 'Deal', id: 'DON-HANG' }],
    }),

    guiEmailDonHang: build.mutation<{ orderCode: string; sentTo: string }, string>({
      query: (orderId) => ({ url: `/api/v1/orders/${orderId}/send-email`, method: 'POST' }),
      invalidatesTags: (_kq, _loi, orderId) => ['HoatDong', { type: 'Deal', id: `DON-${orderId}` }],
    }),
  }),
})

export const {
  useDanhSachDonHangQuery,
  useChiTietDonHangQuery,
  useCapNhatDonHangMutation,
  useGuiEmailDonHangMutation,
  useDanhSachPhieuHoTroQuery,
  useTaoPhieuHoTroMutation,
  useCapNhatPhieuHoTroMutation,
} = afterSalesApi
