/**
 * Mở cửa sổ in / lưu PDF sạch sẽ cho Phiếu Báo giá (từ Deal) hoặc Phiếu Đơn hàng.
 * Không cần thư viện PDF nặng: dùng hộp thoại in chuẩn của trình duyệt ("Save as PDF").
 */

export interface DongInPhieu {
  productName: string
  quantity: number
  unitPriceVnd: number
  lineTotalVnd: number
  note?: string | null
}

export interface ThongTinInPhieu {
  loai: 'BAO_GIA' | 'DON_HANG'
  maPhieu: string
  tenDoanhNghiep: string
  tenKhachHang: string
  ngayTao: string
  trangThai?: string
  ghiChu?: string | null
  tongTienVnd: number
  hangMuc: DongInPhieu[]
}

function esc(s: string | null | undefined): string {
  return (s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function vnd(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(n)) + ' ₫'
}

export function inPhieuPdf(info: ThongTinInPhieu): void {
  const win = window.open('', '_blank', 'width=860,height=720')
  if (!win) {
    window.print()
    return
  }
  const tieuDe = info.loai === 'DON_HANG' ? 'PHIẾU XÁC NHẬN ĐƠN HÀNG' : 'BẢNG BÁO GIÁ SẢN PHẨM / DỊCH VỤ'
  const dongRows = info.hangMuc
    .map(
      (it, idx) => `
      <tr>
        <td style="text-align:center">${idx + 1}</td>
        <td>
          <strong>${esc(it.productName)}</strong>
          ${it.note ? `<div style="color:#666;font-size:12px">${esc(it.note)}</div>` : ''}
        </td>
        <td style="text-align:right">${it.quantity}</td>
        <td style="text-align:right">${vnd(it.unitPriceVnd)}</td>
        <td style="text-align:right"><strong>${vnd(it.lineTotalVnd)}</strong></td>
      </tr>`,
    )
    .join('')

  win.document.write(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${esc(tieuDe)} - ${esc(info.maPhieu)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #111827; margin: 32px; line-height: 1.5; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111827; padding-bottom: 14px; margin-bottom: 20px; }
    .brand { font-size: 18px; font-weight: 700; }
    .title { font-size: 20px; font-weight: 700; text-align: right; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; margin-bottom: 18px; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #d1d5db; padding: 9px 10px; font-size: 14px; vertical-align: top; }
    th { background: #f3f4f6; text-align: left; }
    .total { margin-top: 16px; text-align: right; font-size: 17px; font-weight: 700; }
    .note { margin-top: 16px; font-size: 13px; color: #374151; background: #f9fafb; padding: 10px 12px; border-radius: 6px; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <div class="brand">${esc(info.tenDoanhNghiep)}</div>
      <div style="font-size:13px;color:#4b5563">Hệ thống CRM &amp; Trợ lý AI</div>
    </div>
    <div>
      <div class="title">${esc(tieuDe)}</div>
      <div style="text-align:right;font-size:13px;color:#4b5563">Mã: <strong>${esc(info.maPhieu)}</strong></div>
    </div>
  </div>
  <div class="meta">
    <div><strong>Khách hàng:</strong> ${esc(info.tenKhachHang)}</div>
    <div><strong>Ngày lập:</strong> ${esc(info.ngayTao)}</div>
    ${info.trangThai ? `<div><strong>Trạng thái:</strong> ${esc(info.trangThai)}</div>` : ''}
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:44px;text-align:center">STT</th>
        <th>Sản phẩm / Dịch vụ</th>
        <th style="width:70px;text-align:right">SL</th>
        <th style="width:130px;text-align:right">Đơn giá</th>
        <th style="width:140px;text-align:right">Thành tiền</th>
      </tr>
    </thead>
    <tbody>${dongRows}</tbody>
  </table>
  <div class="total">Tổng cộng: ${vnd(info.tongTienVnd)}</div>
  ${info.ghiChu ? `<div class="note"><strong>Ghi chú:</strong> ${esc(info.ghiChu)}</div>` : ''}
  <script>window.onload = () => { setTimeout(() => window.print(), 200); };</script>
</body>
</html>`)
  win.document.close()
}
