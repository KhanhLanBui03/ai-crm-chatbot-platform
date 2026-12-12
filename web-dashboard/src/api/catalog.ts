import { apiSlice } from '@/api/apiSlice'
import type { Page } from '@/types/api'

export type LoaiMucDanhMuc = 'GOODS' | 'SERVICE'
export type TrangThaiDanhMuc = 'ACTIVE' | 'INACTIVE'

export interface MucDanhMuc {
  id: string
  sku: string | null
  name: string
  itemType: LoaiMucDanhMuc
  unit: string
  unitPriceVnd: number
  trackInventory: boolean
  stockQty: number | null
  status: TrangThaiDanhMuc
  description: string | null
  createdAt: string
  updatedAt: string
}

export interface KetQuaImportDanhMuc {
  imported: number
  updated: number
  skipped: number
  errors: string[]
}

const catalogApi = apiSlice.injectEndpoints({
  endpoints: (build) => ({
    danhSachDanhMuc: build.query<
      Page<MucDanhMuc>,
      { q?: string; itemType?: LoaiMucDanhMuc; status?: TrangThaiDanhMuc; page?: number; size?: number }
    >({
      query: (params) => ({ url: '/api/v1/catalog', params }),
      providesTags: ['Catalog'],
    }),

    taoMucDanhMuc: build.mutation<
      MucDanhMuc,
      {
        sku?: string | null
        name: string
        itemType: LoaiMucDanhMuc
        unit: string
        unitPriceVnd: number
        trackInventory: boolean
        stockQty?: number | null
        description?: string | null
      }
    >({
      query: (body) => ({ url: '/api/v1/catalog', method: 'POST', body }),
      invalidatesTags: ['Catalog'],
    }),

    suaMucDanhMuc: build.mutation<
      MucDanhMuc,
      {
        id: string
        sku?: string | null
        name?: string
        itemType?: LoaiMucDanhMuc
        unit?: string
        unitPriceVnd?: number
        trackInventory?: boolean
        stockQty?: number | null
        status?: TrangThaiDanhMuc
        description?: string | null
      }
    >({
      query: ({ id, ...body }) => ({ url: `/api/v1/catalog/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Catalog'],
    }),

    xoaMucDanhMuc: build.mutation<void, string>({
      query: (id) => ({ url: `/api/v1/catalog/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Catalog'],
    }),

    importDanhMuc: build.mutation<KetQuaImportDanhMuc, { csv: string }>({
      query: (body) => ({ url: '/api/v1/catalog/import', method: 'POST', body }),
      invalidatesTags: ['Catalog'],
    }),
  }),
})

export const {
  useDanhSachDanhMucQuery,
  useTaoMucDanhMucMutation,
  useSuaMucDanhMucMutation,
  useXoaMucDanhMucMutation,
  useImportDanhMucMutation,
} = catalogApi
