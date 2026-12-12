// [PRODUCTION] Điểm vào của widget nhúng (UC009 bước 9–11, UC010).
//
// Doanh nghiệp dán một thẻ:
//   <script src="https://<gateway>/widget.js" data-widget-key="wk_..." async></script>
// Tuỳ chọn data-api-url khi API nằm ở địa chỉ khác nơi phục vụ widget.js.

import { LoiApi, WidgetApi, type ThongTinLienHe, type TinNhan, type YeuCauDanhGia } from './api'
import { docToken, luuToken, xoaToken } from './session'
import { GiaoDienChat } from './ui'

const CHU_KY_HOI_MS = 5000
const DANG_CO_NHAN_VIEN = new Set(['PENDING_AGENT', 'AGENT_HANDLING'])

/**
 * Thẻ <script> của CHÍNH widget, ghi nhớ NGAY khi file vừa chạy. `document.currentScript` chỉ có giá trị
 * trong lúc thẻ đang thực thi — nếu đợi tới DOMContentLoaded (thẻ `async` chạy khi trang chưa tải xong)
 * thì nó đã là null và phải đoán bằng querySelector, dễ chọn nhầm khi trang có nhiều thẻ.
 */
const theCuaToi = document.currentScript

function timThe(): HTMLScriptElement | null {
  if (theCuaToi instanceof HTMLScriptElement && theCuaToi.dataset.widgetKey) return theCuaToi
  // Bản dev chạy dạng module nên không có currentScript — lúc đó mới tìm theo thuộc tính
  return document.querySelector<HTMLScriptElement>('script[data-widget-key]')
}

class WidgetApp {
  private token: string | null
  private trangThai: string | null = null
  private moc: string | null = null
  private hoi: number | undefined
  private daKhoiTao = false
  private dangKhoiTao: Promise<void> | null = null
  /** Đã tự bật ô "để lại thông tin" một lần (lúc chuyển sang nhân viên) — không bật lại liên tục. */
  private daHoiThongTin = false
  private readonly ui: GiaoDienChat
  private readonly api: WidgetApi
  private readonly key: string

  constructor(key: string, apiUrl: string) {
    this.key = key
    this.api = new WidgetApi(apiUrl)
    this.token = docToken(key)
    const chuNha = document.createElement('div')
    chuNha.id = 'crm-ai-widget'
    document.body.appendChild(chuNha)
    this.ui = new GiaoDienChat(chuNha, {
      onGui: (n) => void this.gui(n),
      onGapNhanVien: () => void this.gapNhanVien(),
      onMo: () => this.batDauHoi(),
      onDeLaiThongTin: (tt) => void this.deLaiThongTin(tt),
      onDanhGia: (id, yc) => this.danhGia(id, yc),
    })
  }

  khoiTao(): Promise<void> {
    if (this.daKhoiTao) return Promise.resolve()
    // Dùng chung một promise để khách gửi tin trước khi mở phiên xong không tạo hai phiên song song (UC009/UC041).
    this.dangKhoiTao ??= this.thucHienKhoiTao().finally(() => {
      this.dangKhoiTao = null
    })
    return this.dangKhoiTao
  }

  mo(): void {
    this.ui.mo()
  }

  dong(): void {
    this.ui.dong()
  }

  chuyenDoi(): void {
    if (this.ui.dangMo) {
      this.ui.dong()
    } else {
      this.ui.mo()
    }
  }

  async nhanDien(duLieu: {
    name?: string | null
    fullName?: string | null
    phone?: string | null
    email?: string | null
    consent?: boolean
  }): Promise<void> {
    if (duLieu.consent === false) return
    const fullName = (duLieu.fullName ?? duLieu.name ?? '').trim() || null
    const phone = (duLieu.phone ?? '').trim() || null
    const email = (duLieu.email ?? '').trim() || null
    if (!fullName && !phone && !email) return
    await this.deLaiThongTin({ fullName, phone, email, consent: true })
  }

  async guiTuSdk(noiDung: string): Promise<void> {
    const text = noiDung.trim()
    if (!text) return
    this.ui.mo()
    await this.gui(text)
  }

  dienSan(noiDung: string): void {
    this.ui.datNoiDungNhap(noiDung)
  }

  private async thucHienKhoiTao(): Promise<void> {
    try {
      const p = await this.api.moPhien(this.key, this.token)
      this.daKhoiTao = true
      if (p.status === 'SUSPENDED' || !p.token) {
        this.ui.hienTamNgung()
        return
      }
      this.token = p.token
      luuToken(this.key, p.token)
      this.ui.apDungGiaoDien(p.appearance)
      this.ui.hienLoiChao(p.appearance?.greetingMessage ?? null)
      this.ui.datDaDeLaiThongTin(p.infoShared)
      this.daHoiThongTin = DANG_CO_NHAN_VIEN.has(p.conversationStatus ?? '') // tải lại trang: không bật ô lần nữa
      this.capNhat(p.conversationStatus, p.messages)
    } catch (e) {
      // 403 = tên miền chưa được phép (UC009 10.2): KHÔNG hiện widget trên trang nhúng trái phép
      if (e instanceof LoiApi && (e.maHttp === 403 || e.maHttp === 404)) {
        document.getElementById('crm-ai-widget')?.remove()
        console.warn('[CRM AI widget]', e.message)
        return
      }
      this.ui.hienLoiChao(null)
      this.ui.baoLoi(e instanceof Error ? e.message : 'Không mở được khung chat.')
    }
  }

  private capNhat(trangThai: string | null, ds: TinNhan[]): void {
    if (trangThai) this.trangThai = trangThai
    if (ds.length > 0) {
      this.ui.themTin(ds)
      this.moc = ds[ds.length - 1].sentAt
    }
    // Chỉ cho bấm "Gặp nhân viên" khi đã có hội thoại và AI đang giữ
    this.ui.datCoTheGapNhanVien(this.trangThai === 'BOT_HANDLING')
    this.ui.datNguoiTraLoi(this.trangThai)
    // Hội thoại vừa chuyển sang nhân viên → đúng lúc khách cần được liên hệ lại
    if (this.trangThai && DANG_CO_NHAN_VIEN.has(this.trangThai) && !this.daHoiThongTin) {
      this.daHoiThongTin = true
      if (!this.ui.daDeLaiThongTin) this.ui.hienFormThongTin()
    }
    this.batDauHoi()
  }

  private async deLaiThongTin(tt: ThongTinLienHe): Promise<void> {
    if (!this.token) {
      await this.khoiTao()
      if (!this.token) return
    }
    try {
      const kq = await this.api.deLaiThongTin(this.token, tt)
      this.ui.datDaDeLaiThongTin(true)
      this.capNhat(kq.conversationStatus, kq.messages)
      if (kq.messages.length === 0) {
        // Chưa có hội thoại nên máy chủ không chèn tin — tự báo cho khách yên tâm
        this.ui.themTin([{ id: 'da-de-lai', senderType: 'SYSTEM', content: 'Cảm ơn bạn! Nhân viên sẽ liên hệ lại sớm.', citations: [], sentAt: new Date().toISOString() }])
      }
    } catch (e) {
      if (e instanceof LoiApi && e.maHttp === 401) {
        this.xuLyLoi(e)
        return
      }
      this.ui.baoLoiFormThongTin(e instanceof Error ? e.message : 'Chưa gửi được, bạn thử lại nhé.')
    }
  }

  private async gui(noiDung: string): Promise<void> {
    const tamId = this.ui.themTinTam(noiDung)
    this.ui.baoLoi(null)
    this.ui.datDangGo(true)
    try {
      if (!this.token) {
        await this.khoiTao()
        if (!this.token) {
          this.ui.chotTinTam(tamId)
          this.ui.datDangGo(false)
          return
        }
      }
      const kq = await this.api.guiTin(this.token, noiDung)
      const tinKhach = kq.messages.find((m) => m.senderType === 'CUSTOMER')
      this.ui.chotTinTam(tamId, tinKhach)
      this.ui.datDangGo(false)
      this.capNhat(kq.conversationStatus, kq.messages)
    } catch (e) {
      this.ui.chotTinTam(tamId)
      this.ui.datDangGo(false)
      this.ui.khoiPhucNhap(noiDung)
      this.xuLyLoi(e)
    }
  }

  /** UC027 — lỗi ném lại để giao diện hiện ngay dưới tin; token hết hạn thì xử lý như mọi lượt khác. */
  private async danhGia(messageId: string, yc: YeuCauDanhGia): Promise<void> {
    if (!this.token) throw new Error('Phiên trò chuyện đã hết, bạn tải lại trang nhé.')
    try {
      await this.api.danhGia(this.token, messageId, yc)
    } catch (e) {
      if (e instanceof LoiApi && e.maHttp === 401) this.xuLyLoi(e)
      throw e
    }
  }

  private async gapNhanVien(): Promise<void> {
    if (!this.token) return
    this.ui.baoLoi(null)
    try {
      const kq = await this.api.gapNhanVien(this.token)
      this.capNhat(kq.conversationStatus, kq.messages)
    } catch (e) {
      this.xuLyLoi(e)
    }
  }

  /** Hỏi tin nhân viên trả lời (UC013) — chỉ khi khung đang mở VÀ hội thoại đang ở phía nhân viên. */
  private batDauHoi(): void {
    const canHoi = this.ui.dangMo && this.trangThai !== null && DANG_CO_NHAN_VIEN.has(this.trangThai)
    if (canHoi && this.hoi === undefined) {
      this.hoi = window.setInterval(() => void this.hoiTinMoi(), CHU_KY_HOI_MS)
    } else if (!canHoi && this.hoi !== undefined) {
      window.clearInterval(this.hoi)
      this.hoi = undefined
    }
  }

  private async hoiTinMoi(): Promise<void> {
    if (!this.token || !this.ui.dangMo) {
      this.batDauHoi()
      return
    }
    try {
      const kq = await this.api.tinMoi(this.token, this.moc)
      this.capNhat(kq.conversationStatus, kq.messages)
    } catch {
      /* lỗi mạng tạm thời khi hỏi định kỳ — lần sau thử lại, không làm phiền khách */
    }
  }

  private xuLyLoi(e: unknown): void {
    if (e instanceof LoiApi && e.maHttp === 401) {
      // Token hết hạn / bị thu hồi: bỏ token cũ, mở phiên mới ở lần gửi sau
      xoaToken(this.key)
      this.token = null
      this.daKhoiTao = false
    }
    this.ui.baoLoi(e instanceof Error ? e.message : 'Có lỗi xảy ra, bạn thử lại sau nhé.')
  }
}

type AiCrmCommand = 'open' | 'close' | 'toggle' | 'identify' | 'send' | 'prefill'

interface AiCrmSdkFn {
  (cmd: AiCrmCommand, payload?: unknown): void
  q?: IArguments[]
}

declare global {
  interface Window {
    AiCrm?: AiCrmSdkFn
    AiCrmWidget?: AiCrmSdkFn
  }
}

function ganSdk(app: WidgetApp): void {
  const hangDoiTruoc = window.AiCrm?.q ?? window.AiCrmWidget?.q ?? []

  const xuLy = (cmd: AiCrmCommand, payload?: unknown) => {
    switch (cmd) {
      case 'open':
        app.mo()
        break
      case 'close':
        app.dong()
        break
      case 'toggle':
        app.chuyenDoi()
        break
      case 'identify':
        if (payload && typeof payload === 'object') {
          void app.nhanDien(payload as Record<string, never>)
        }
        break
      case 'send':
        if (typeof payload === 'string') {
          void app.guiTuSdk(payload)
        }
        break
      case 'prefill':
        if (typeof payload === 'string') {
          app.dienSan(payload)
        } else {
          app.mo()
        }
        break
    }
  }

  const sdk: AiCrmSdkFn = (cmd, payload) => xuLy(cmd, payload)
  window.AiCrm = sdk
  window.AiCrmWidget = sdk

  for (const args of hangDoiTruoc) {
    const cmd = args[0] as AiCrmCommand | undefined
    if (cmd) xuLy(cmd, args[1])
  }
}

function khoiDong(): void {
  const the = timThe()
  const key = the?.dataset.widgetKey
  if (!the || !key) {
    console.warn('[CRM AI widget] Thiếu thuộc tính data-widget-key trên thẻ <script>.')
    return
  }
  if (document.getElementById('crm-ai-widget')) return // đã nhúng hai lần
  const apiUrl = the.dataset.apiUrl || (the.src ? new URL(the.src).origin : window.location.origin)
  const app = new WidgetApp(key, apiUrl)
  ganSdk(app)
  void app.khoiTao()
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', khoiDong)
} else {
  khoiDong()
}
