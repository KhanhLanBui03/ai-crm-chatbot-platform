import { apiSlice } from '@/api/apiSlice'
import type { Page } from '@/types/api'
import type {
  CapNhatGoiRequest,
  ChiTietDoanhNghiepAdmin,
  DoanhNghiepAdmin,
  GiaoDichThanhToanAdmin,
  GoiDichVuAdmin,
  PhanTichNenTang,
  TaiNguyenAiTenant,
  ThongKeNenTang,
  TongHopGiaoDichAdmin,
} from '@/types/admin'

/**
 * RTK Query endpoints cho Cổng Quản trị Nền tảng (`/api/v1/admin/**`).
 *
 * Trước đây mỗi endpoint ở đây bọc lời gọi trong `try/catch` rồi trả về hằng số mẫu khi
 * backend chưa sẵn sàng. Hậu quả: ba trang Tổng quan, Phân tích và Tài nguyên AI hiển thị
 * số bịa mà người xem không hề biết. Đã gỡ bỏ toàn bộ — gọi hụt thì trang hiện lỗi hoặc
 * trạng thái chưa có dữ liệu, đúng như thực tế.
 */

interface ThamSoDoanhNghiep {
  page?: number
  size?: number
  q?: string
  status?: string
  planCode?: string
}

export const adminApi = apiSlice.injectEndpoints({
  endpoints: (build) => ({
    // ── Tổng quan ─────────────────────────────────────────────────────────────
    thongKeNenTang: build.query<ThongKeNenTang, void>({
      query: () => ({ url: '/api/v1/admin/overview' }),
      providesTags: ['AdminOverview'],
    }),

    // ── Doanh nghiệp ─────────────────────────────────────────────────────────
    danhSachDoanhNghiepAdmin: build.query<Page<DoanhNghiepAdmin>, ThamSoDoanhNghiep>({
      query: (params) => ({
        url: '/api/v1/admin/tenants',
        params: {
          page: params.page ?? 0,
          size: params.size ?? 25,
          ...(params.q ? { q: params.q } : {}),
          ...(params.status ? { status: params.status } : {}),
          ...(params.planCode ? { planCode: params.planCode } : {}),
        },
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.items.map(({ id }) => ({ type: 'AdminTenants' as const, id })),
              { type: 'AdminTenants', id: 'LIST' },
            ]
          : [{ type: 'AdminTenants', id: 'LIST' }],
    }),

    khoaDoanhNghiep: build.mutation<DoanhNghiepAdmin, { id: string; reason: string }>({
      query: ({ id, reason }) => ({
        url: `/api/v1/admin/tenants/${id}/suspend`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: 'AdminTenants', id },
        { type: 'AdminTenants', id: 'LIST' },
        'AdminOverview',
      ],
    }),

    kichHoatDoanhNghiep: build.mutation<DoanhNghiepAdmin, { id: string }>({
      query: ({ id }) => ({ url: `/api/v1/admin/tenants/${id}/activate`, method: 'POST' }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: 'AdminTenants', id },
        { type: 'AdminTenants', id: 'LIST' },
        'AdminOverview',
      ],
    }),

    // ── Gói dịch vụ ──────────────────────────────────────────────────────────
    danhSachGoiAdmin: build.query<GoiDichVuAdmin[], void>({
      query: () => ({ url: '/api/v1/admin/plans' }),
      providesTags: ['AdminPlans'],
    }),

    capNhatGoiAdmin: build.mutation<
      GoiDichVuAdmin,
      { code: string; body: CapNhatGoiRequest }
    >({
      query: ({ code, body }) => ({
        url: `/api/v1/admin/plans/${encodeURIComponent(code)}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['AdminPlans', 'AdminOverview'],
    }),

    // ── Chi tiết & thao tác nâng cao Doanh nghiệp ────────────────────────────
    chiTietDoanhNghiepAdmin: build.query<ChiTietDoanhNghiepAdmin, string>({
      query: (id) => ({ url: `/api/v1/admin/tenants/${id}` }),
      providesTags: (_r, _e, id) => [{ type: 'AdminTenants', id }],
    }),

    giaHanDungThuAdmin: build.mutation<
      ChiTietDoanhNghiepAdmin,
      { id: string; days: number }
    >({
      query: ({ id, days }) => ({
        url: `/api/v1/admin/tenants/${id}/extend-trial`,
        method: 'POST',
        body: { days },
      }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: 'AdminTenants', id },
        { type: 'AdminTenants', id: 'LIST' },
        'AdminOverview',
      ],
    }),

    doiGoiDoanhNghiepAdmin: build.mutation<
      ChiTietDoanhNghiepAdmin,
      { id: string; planCode: string; months: number }
    >({
      query: ({ id, planCode, months }) => ({
        url: `/api/v1/admin/tenants/${id}/change-plan`,
        method: 'POST',
        body: { planCode, months },
      }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: 'AdminTenants', id },
        { type: 'AdminTenants', id: 'LIST' },
        'AdminOverview',
        'AdminPlans',
      ],
    }),

    // ── Giao dịch & Đối soát thanh toán ──────────────────────────────────────
    danhSachGiaoDichAdmin: build.query<
      TongHopGiaoDichAdmin,
      { q?: string; status?: string; page?: number; size?: number } | void
    >({
      query: (arg) => {
        const params = arg && typeof arg === 'object' ? arg : {}
        return {
          url: '/api/v1/admin/transactions',
          params: {
            page: params.page ?? 0,
            size: params.size ?? 25,
            ...(params.q ? { q: params.q } : {}),
            ...(params.status ? { status: params.status } : {}),
          },
        }
      },
      providesTags: ['AdminOverview'],
    }),

    xacNhanGiaoDichAdmin: build.mutation<
      GiaoDichThanhToanAdmin,
      { id: string; note?: string }
    >({
      query: ({ id, note }) => ({
        url: `/api/v1/admin/transactions/${id}/confirm`,
        method: 'POST',
        body: { note },
      }),
      invalidatesTags: ['AdminOverview', { type: 'AdminTenants', id: 'LIST' }, 'AdminPlans'],
    }),

    huyGiaoDichAdmin: build.mutation<GiaoDichThanhToanAdmin, { id: string }>({
      query: ({ id }) => ({ url: `/api/v1/admin/transactions/${id}/cancel`, method: 'POST' }),
      invalidatesTags: ['AdminOverview'],
    }),

    // ── Tài nguyên AI ────────────────────────────────────────────────────────
    taiNguyenAiAdmin: build.query<TaiNguyenAiTenant[], { soNgay?: number } | void>({
      query: (arg) => ({
        url: '/api/v1/admin/ai-usage',
        params: { soNgay: (arg && typeof arg === 'object' ? arg.soNgay : undefined) ?? 30 },
      }),
    }),

    // ── Phân tích chuyên sâu nền tảng ─────────────────────────────────────────
    phanTichNenTang: build.query<PhanTichNenTang, { soNgay?: number } | void>({
      query: (arg) => ({
        url: '/api/v1/admin/analytics',
        params: { soNgay: (arg && typeof arg === 'object' ? arg.soNgay : undefined) ?? 30 },
      }),
      providesTags: ['AdminOverview'],
    }),
  }),
})

export const {
  useThongKeNenTangQuery,
  useDanhSachDoanhNghiepAdminQuery,
  useChiTietDoanhNghiepAdminQuery,
  useKhoaDoanhNghiepMutation,
  useKichHoatDoanhNghiepMutation,
  useGiaHanDungThuAdminMutation,
  useDoiGoiDoanhNghiepAdminMutation,
  useDanhSachGoiAdminQuery,
  useCapNhatGoiAdminMutation,
  useDanhSachGiaoDichAdminQuery,
  useXacNhanGiaoDichAdminMutation,
  useHuyGiaoDichAdminMutation,
  useTaiNguyenAiAdminQuery,
  usePhanTichNenTangQuery,
} = adminApi
