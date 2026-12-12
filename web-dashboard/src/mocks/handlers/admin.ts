import { HttpResponse, delay, http } from 'msw'

import {
  DOANH_NGHIEP_MAU,
  GOI_DICH_VU_MAU,
  THONG_KE_NEN_TANG,
} from '@/mocks/du-lieu-admin'
import { locTheo, ok, trangHoa } from '@/mocks/tienIch'
import type {
  GoiDichVuAdmin,
  PhanTichNenTang,
  TaiNguyenAiTenant,
  ThongKeNenTang,
} from '@/types/admin'

/**
 * Dữ liệu mẫu cho Cổng Quản trị, CHỈ dùng khi `VITE_USE_MOCK=true`.
 *
 * Khác hẳn cơ chế cũ: trước đây `api/admin.ts` tự bắt lỗi rồi trả hằng số mẫu ngay cả khi
 * chạy với backend thật, nên người xem không biết mình đang nhìn số giả. Nay mock chỉ chạy
 * khi người phát triển chủ động bật cờ, và `.env` lẫn `docker-compose.yml` đều đặt `false`.
 *
 * Các handler dưới đây phải trả đúng hình dạng của `AdminStatsDtos.java`, nếu không bật cờ
 * lên là giao diện vỡ.
 */

let dsDoanhNghiep = [...DOANH_NGHIEP_MAU]

const dsGoiDV: GoiDichVuAdmin[] = GOI_DICH_VU_MAU.map((g) => ({
  code: g.code,
  name: g.name,
  monthlyPriceVnd: g.monthlyPriceVnd,
  maxUsers: g.maxUsers,
  conversationQuota: g.maxConversationsPerMonth,
  aiTokenQuota: g.maxTokensPerMonth,
  maxDocuments: g.maxDocuments,
  maxChannels: g.maxChannels,
  soDoanhNghiepDangDung: g.tenantCount,
}))

const tongQuan: ThongKeNenTang = {
  tinhLuc: new Date().toISOString(),
  tongDoanhNghiep: THONG_KE_NEN_TANG.tongDoanhNghiep,
  doanhNghiepHoatDong: THONG_KE_NEN_TANG.doanhNghiepHoatDong,
  doanhNghiepDungThu: THONG_KE_NEN_TANG.doanhNghiepDungThu,
  doanhNghiepBiKhoa: THONG_KE_NEN_TANG.doanhNghiepBiKhoa,
  doanhNghiepHetHan: THONG_KE_NEN_TANG.doanhNghiepHetHan,
  mrrVnd: THONG_KE_NEN_TANG.mrrVnd,
  tongHoiThoaiChuKy: THONG_KE_NEN_TANG.tongHoiThoaiThang,
  tongTokenAiChuKy: THONG_KE_NEN_TANG.tongTokenAiThang,
  phanBoTheoGoi: THONG_KE_NEN_TANG.phanBoTheoGoi.map((p) => ({
    maGoi: p.goi.toUpperCase(),
    tenGoi: p.goi,
    soDoanhNghiep: p.soLuong,
  })),
  tangTruongThang: THONG_KE_NEN_TANG.tangTruongThang.map((t) => ({
    thang: t.thang,
    soDoanhNghiep: t.soDoanhNghiep,
    mrrVnd: t.mrr,
  })),
}

const taiNguyenAi: TaiNguyenAiTenant[] = dsDoanhNghiep.map((dn) => ({
  tenantId: dn.id,
  tenDoanhNghiep: dn.companyName,
  maGoi: dn.planCode,
  tokenDaDung: dn.tokenUsed,
  tokenHanMuc: dsGoiDV.find((g) => g.code === dn.planCode)?.aiTokenQuota ?? 0,
  // 1.000 token ≈ 75 ₫ — chỉ là con số minh hoạ cho chế độ mock.
  chiPhiVnd: Math.round((dn.tokenUsed / 1000) * 75),
  doTreTrungBinhMs: dn.conversationCount > 0 ? 240 : null,
  soLuotXuLy: dn.conversationCount,
}))

function dungPhanTich(soNgay: number): PhanTichNenTang {
  const denNgay = new Date()
  const tuNgay = new Date(denNgay.getTime() - (soNgay - 1) * 86_400_000)
  const ngay = (d: Date) => d.toISOString().slice(0, 10)

  const tongLuot = taiNguyenAi.reduce((s, t) => s + t.soLuotXuLy, 0)
  const tongToken = taiNguyenAi.reduce((s, t) => s + t.tokenDaDung, 0)
  const tongChiPhi = taiNguyenAi.reduce((s, t) => s + t.chiPhiVnd, 0)

  return {
    tinhLuc: new Date().toISOString(),
    tuNgay: ngay(tuNgay),
    denNgay: ngay(denNgay),
    chiSo: {
      tongLuotXuLy: tongLuot,
      tongToken,
      tongChiPhiVnd: tongChiPhi,
      doTreTrungBinhMs: 268,
      tiLeTuChoi: 0.074,
      tiLePhanHoiTichCuc: 0.862,
    },
    tokenTheoNgay: Array.from({ length: Math.min(soNgay, 30) }, (_, i) => {
      const d = new Date(denNgay.getTime() - i * 86_400_000)
      const token = Math.round(tongToken / Math.min(soNgay, 30))
      return { ngay: ngay(d), token, chiPhiVnd: Math.round((token / 1000) * 75) }
    }).reverse(),
    phanBoNhanh: [
      { ten: 'RAG', soLuot: Math.round(tongLuot * 0.52) },
      { ten: 'SMALL_TALK', soLuot: Math.round(tongLuot * 0.21) },
      { ten: 'CLARIFY', soLuot: Math.round(tongLuot * 0.14) },
      { ten: 'HANDOFF', soLuot: Math.round(tongLuot * 0.13) },
    ],
    phanBoMoHinh: [
      { ten: 'gemini-2.0-flash', soLuot: Math.round(tongLuot * 0.78) },
      { ten: 'gemini-2.0-pro', soLuot: Math.round(tongLuot * 0.22) },
    ],
    phanBoKenh: [
      { ten: 'WEB_WIDGET', soLuot: Math.round(tongLuot * 0.68) },
      { ten: 'FACEBOOK', soLuot: Math.round(tongLuot * 0.19) },
      { ten: 'ZALO', soLuot: Math.round(tongLuot * 0.13) },
    ],
    tangTruongThang: tongQuan.tangTruongThang,
    topDoanhNghiep: [...taiNguyenAi]
      .sort((a, b) => b.tokenDaDung - a.tokenDaDung)
      .slice(0, 10),
  }
}

export const adminHandlers = [
  // ── Tổng quan nền tảng ────────────────────────────────────────────────────
  http.get('/api/v1/admin/overview', async () => {
    await delay(300)
    return HttpResponse.json(ok(tongQuan))
  }),

  // ── Phân tích nền tảng ────────────────────────────────────────────────────
  http.get('/api/v1/admin/analytics', async ({ request }) => {
    await delay(350)
    const soNgay = Number(new URL(request.url).searchParams.get('soNgay') ?? 30)
    return HttpResponse.json(ok(dungPhanTich(Number.isFinite(soNgay) ? soNgay : 30)))
  }),

  // ── Danh sách doanh nghiệp ───────────────────────────────────────────────
  http.get('/api/v1/admin/tenants', async ({ request }) => {
    await delay(350)
    const url = new URL(request.url)
    const trangThai = url.searchParams.get('status')
    const goi = url.searchParams.get('planCode')

    let ket = [...dsDoanhNghiep]
    ket = locTheo(ket, trangThai, (m, v) => m.status === v)
    ket = locTheo(ket, goi, (m, v) => m.planCode === v)

    return HttpResponse.json(
      ok(
        trangHoa(ket as unknown as Record<string, unknown>[], {
          url,
          timTrong: (m) => [
            m.companyName as string,
            m.contactEmail as string,
            m.slug as string,
            (m.industry as string) || '',
          ],
          sapMacDinh: '-createdAt',
        }),
      ),
    )
  }),

  // ── Chi tiết doanh nghiệp ────────────────────────────────────────────────
  http.get('/api/v1/admin/tenants/:id', async ({ params }) => {
    await delay(200)
    const dn = dsDoanhNghiep.find((d) => d.id === params.id)
    if (!dn) return HttpResponse.json(ok(null), { status: 404 })
    return HttpResponse.json(ok(dn))
  }),

  // ── Khóa doanh nghiệp ────────────────────────────────────────────────────
  http.post('/api/v1/admin/tenants/:id/suspend', async ({ params, request }) => {
    await delay(400)
    const than = (await request.json()) as { reason: string }
    const viTri = dsDoanhNghiep.findIndex((d) => d.id === params.id)
    if (viTri === -1) return HttpResponse.json(ok(null), { status: 404 })
    dsDoanhNghiep[viTri] = {
      ...dsDoanhNghiep[viTri],
      status: 'SUSPENDED',
      suspendedReason: than.reason,
    }
    return HttpResponse.json(ok(dsDoanhNghiep[viTri]))
  }),

  // ── Mở khóa doanh nghiệp ─────────────────────────────────────────────────
  http.post('/api/v1/admin/tenants/:id/activate', async ({ params }) => {
    await delay(300)
    const viTri = dsDoanhNghiep.findIndex((d) => d.id === params.id)
    if (viTri === -1) return HttpResponse.json(ok(null), { status: 404 })
    dsDoanhNghiep[viTri] = {
      ...dsDoanhNghiep[viTri],
      status: 'ACTIVE',
      suspendedReason: null,
    }
    return HttpResponse.json(ok(dsDoanhNghiep[viTri]))
  }),

  // ── Danh sách gói dịch vụ ─────────────────────────────────────────────────
  // Không còn handler PATCH: backend không có endpoint sửa gói, và vai trò `crm_app`
  // đã bị thu hồi quyền ghi trên `platform.subscription_plans` từ V111.
  http.get('/api/v1/admin/plans', async () => {
    await delay(250)
    return HttpResponse.json(ok(dsGoiDV))
  }),

  // ── Tài nguyên & Chi phí AI ───────────────────────────────────────────────
  http.get('/api/v1/admin/ai-usage', async () => {
    await delay(300)
    return HttpResponse.json(ok(taiNguyenAi))
  }),
]
