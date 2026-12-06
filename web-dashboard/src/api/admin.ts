import { apiSlice } from '@/api/apiSlice'
import { axiosClient } from '@/api/axiosClient'
import type { Page } from '@/types/api'
import type {
  DoanhNghiepAdmin,
  GoiDichVuAdmin,
  PhanTichNenTang,
  TaiNguyenAiTenant,
  ThongKeNenTang,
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
      queryFn: async ({ id, reason }) => {
        const res = await axiosClient.post<DoanhNghiepAdmin>(
          `/api/v1/admin/tenants/${id}/suspend`,
          { reason },
        )
        return { data: res.data }
      },
      invalidatesTags: (_r, _e, { id }) => [
        { type: 'AdminTenants', id },
        { type: 'AdminTenants', id: 'LIST' },
        'AdminOverview',
      ],
    }),

    kichHoatDoanhNghiep: build.mutation<DoanhNghiepAdmin, { id: string }>({
      queryFn: async ({ id }) => {
        const res = await axiosClient.post<DoanhNghiepAdmin>(
          `/api/v1/admin/tenants/${id}/activate`,
        )
        return { data: res.data }
      },
      invalidatesTags: (_r, _e, { id }) => [
        { type: 'AdminTenants', id },
        { type: 'AdminTenants', id: 'LIST' },
        'AdminOverview',
      ],
    }),

    // ── Gói dịch vụ ──────────────────────────────────────────────────────────
    // Chỉ đọc. `V111__grants_cho_crm_app.sql` đã thu hồi quyền ghi trên
    // `platform.subscription_plans` của vai trò `crm_app`, nên không có endpoint sửa gói.
    danhSachGoiAdmin: build.query<GoiDichVuAdmin[], void>({
      query: () => ({ url: '/api/v1/admin/plans' }),
      providesTags: ['AdminPlans'],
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
  useKhoaDoanhNghiepMutation,
  useKichHoatDoanhNghiepMutation,
  useDanhSachGoiAdminQuery,
  useTaiNguyenAiAdminQuery,
  usePhanTichNenTangQuery,
} = adminApi
