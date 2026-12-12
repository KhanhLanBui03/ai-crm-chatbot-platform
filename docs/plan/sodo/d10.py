"""Hình 4.10 — Sơ đồ tuần tự: luồng chat của tác tử AI (UC010 · UC022 · UC023 · UC025).

Ký hiệu UML cổ điển của Jacobson: người que cho tác nhân, vòng tròn có gạch đứng cho
lớp biên, vòng tròn có mũi tên cho lớp điều khiển, vòng tròn có gạch chân cho lớp thực
thể. Thanh kích hoạt vẽ trên đường đời trong khoảng đối tượng đang làm việc.

Nguồn các bước: ai-service/src/ai/orchestrator/turn.py (bước 3–10) và
ai-service/src/ai/rag/answerer.py (ba lối ra của nhánh truy hồi).
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib_sodo import (  # noqa: E402
    ACCENT, INK, LINK, MUTED, PAPER, RULE_SOLID, esc, ghichu, khung_alt, msg, msg_self, trang,
)

VW, VH = 1540, 1240
B = []
CY = 60           # tâm biểu tượng đầu đường đời
Y_LINE = CY + 62  # đường đời bắt đầu ngay dưới nhãn
Y_BOT = 1110

NEN_KICH_HOAT = "rgba(46,90,168,0.16)"


# ─── Ký hiệu UML ─────────────────────────────────────────────────────────────
def _nhan(cx, ten, sub, mau):
    o = [f'<text x="{cx}" y="{CY + 40}" class="name mid" style="fill:{mau};font-size:12px">'
         f'{esc(ten)}</text>']
    if sub:
        o.append(f'<text x="{cx}" y="{CY + 54}" class="sub mid">{esc(sub)}</text>')
    return o


def _than(cx, mau):
    """Đường đời nét đứt chạy từ dưới nhãn xuống đáy."""
    return (f'<line x1="{cx}" y1="{Y_LINE}" x2="{cx}" y2="{Y_BOT}" stroke="{RULE_SOLID}" '
            f'stroke-width="0.9" stroke-dasharray="3,4"/>')


def tac_nhan(cx, ten, sub=None, mau=INK):
    """Người que — tác nhân ngoài hệ thống."""
    y = CY - 16
    o = [_than(cx, mau),
         f'<g fill="none" stroke="{mau}" stroke-width="1.6" stroke-linecap="round">'
         f'<circle cx="{cx}" cy="{y + 6}" r="6.5"/>'
         f'<line x1="{cx}" y1="{y + 13}" x2="{cx}" y2="{y + 27}"/>'
         f'<line x1="{cx - 11}" y1="{y + 18}" x2="{cx + 11}" y2="{y + 18}"/>'
         f'<line x1="{cx}" y1="{y + 27}" x2="{cx - 9}" y2="{y + 38}"/>'
         f'<line x1="{cx}" y1="{y + 27}" x2="{cx + 9}" y2="{y + 38}"/></g>']
    return "\n".join(o + _nhan(cx, ten, sub, mau))


def bien(cx, ten, sub=None, mau=LINK):
    """Lớp biên — vòng tròn có gạch đứng bên trái. Giao diện hoặc cổng ra ngoài."""
    o = [_than(cx, mau),
         f'<g fill="{PAPER}" stroke="{mau}" stroke-width="1.6" stroke-linecap="round">'
         f'<line x1="{cx - 24}" y1="{CY - 15}" x2="{cx - 24}" y2="{CY + 15}"/>'
         f'<line x1="{cx - 24}" y1="{CY}" x2="{cx - 15}" y2="{CY}"/>'
         f'<circle cx="{cx}" cy="{CY}" r="15"/></g>']
    return "\n".join(o + _nhan(cx, ten, sub, mau))


def dieu_khien(cx, ten, sub=None, mau=LINK):
    """Lớp điều khiển — vòng tròn có mũi tên ở đỉnh. Dịch vụ điều phối."""
    o = [_than(cx, mau),
         f'<g fill="{PAPER}" stroke="{mau}" stroke-width="1.6" stroke-linecap="round" '
         f'stroke-linejoin="round">'
         f'<circle cx="{cx}" cy="{CY}" r="15"/>'
         f'<polyline points="{cx - 9},{CY - 16} {cx - 2},{CY - 14} {cx - 5},{CY - 7}" '
         f'fill="none"/></g>']
    return "\n".join(o + _nhan(cx, ten, sub, mau))


def thuc_the(cx, ten, sub=None, mau=MUTED):
    """Lớp thực thể — vòng tròn có gạch chân. Nơi dữ liệu nằm lại."""
    o = [_than(cx, mau),
         f'<g fill="{PAPER}" stroke="{mau}" stroke-width="1.6" stroke-linecap="round">'
         f'<circle cx="{cx}" cy="{CY - 2}" r="15"/>'
         f'<line x1="{cx - 15}" y1="{CY + 17}" x2="{cx + 15}" y2="{CY + 17}"/></g>']
    return "\n".join(o + _nhan(cx, ten, sub, mau))


def kich_hoat(cx, y1, y2, mau=LINK):
    """Thanh kích hoạt: khoảng thời gian đối tượng đang thực sự làm việc."""
    return (f'<rect x="{cx - 5}" y="{y1}" width="10" height="{y2 - y1}" '
            f'fill="{NEN_KICH_HOAT}" stroke="{mau}" stroke-width="1"/>')


# ─── Tám đường đời ───────────────────────────────────────────────────────────
KH, GD, CTRL, AI, ROUT, KHO, LLM, SO = 110, 300, 490, 700, 900, 1080, 1260, 1440

B.append(tac_nhan(KH, "Khách hàng"))
B.append(bien(GD, "GD_KhungChat", "web-widget"))
B.append(dieu_khien(CTRL, "Ctrl_HoiThoai", "java-core"))
B.append(dieu_khien(AI, "DV_TacTuAI", "ai-service", ACCENT))
B.append(dieu_khien(ROUT, "BoDinhTuyen", "ai-classify"))
B.append(thuc_the(KHO, "KhoTriThuc", "pgvector"))
B.append(bien(LLM, "MoHinhNgonNgu", "Gemini"))
B.append(thuc_the(SO, "SoTuongTac", "ai_interactions"))

# ─── Thanh kích hoạt ─────────────────────────────────────────────────────────
B.append(kich_hoat(KH, 160, 1058, INK))
B.append(kich_hoat(GD, 160, 1058))
B.append(kich_hoat(CTRL, 198, 1020))
B.append(kich_hoat(AI, 296, 982, ACCENT))
B.append(kich_hoat(ROUT, 394, 432))
B.append(kich_hoat(KHO, 634, 674, MUTED))
B.append(kich_hoat(LLM, 710, 750))
B.append(kich_hoat(SO, 942, 962, MUTED))

# ─── Tiếp nhận tin nhắn ──────────────────────────────────────────────────────
B.append(msg(KH, GD, 160, "1. GuiTinNhan(noiDung)"))
B.append(msg(GD, CTRL, 198, "1.1 TiepNhanTin(widgetKey, noiDung)"))
B.append(msg_self(CTRL, 226, 30, "1.2 Lưu tin nhắn, kiểm hạn mức gói"))

# ─── Định tuyến ý định ───────────────────────────────────────────────────────
B.append(msg(CTRL, AI, 296, "2. XuLyLuot(tenantId, cauHoi)", "accent"))
B.append(msg_self(AI, 324, 30, "2.1 Chuẩn hoá tiếng Việt, kiểm tiêm chỉ thị"))
B.append(msg(AI, ROUT, 394, "2.2 PhanLoaiYDinh(cauHoi)"))
B.append(msg(ROUT, AI, 430, "2.3 ý định + độ tin cậy", "muted", dash=True))
B.append(msg_self(AI, 458, 30, "2.4 So ngưỡng, chọn nhánh xử lý"))

# ─── Ba lối ra ───────────────────────────────────────────────────────────────
B.append(khung_alt(610, 516, 760, 60, "[đường nhanh — độ tin cậy ≥ 0,85]"))
B.append(msg_self(AI, 552, 26, "3. Trả mẫu câu dựng sẵn — không gọi mô hình ngôn ngữ"))

B.append(khung_alt(610, 592, 760, 232, "[nhánh truy hồi tri thức — đủ căn cứ]"))
B.append(msg(AI, KHO, 634, "4. TimDoanLienQuan(vector, tenantId)"))
B.append(msg(KHO, AI, 672, "4.1 12 đoạn gần nhất kèm điểm", "muted", dash=True))
B.append(msg(AI, LLM, 710, "5. SinhCauTraLoi(cauHoi, cacDoan)"))
B.append(msg(LLM, AI, 748, "5.1 câu trả lời đã sinh", "muted", dash=True))
B.append(msg_self(AI, 776, 30, "5.2 Hậu kiểm trích dẫn, đo độ bám nguồn"))

B.append(khung_alt(610, 840, 760, 64, "[dưới sàn liên quan hoặc câu không bám nguồn]"))
B.append(msg_self(AI, 878, 26, "6. Trả câu từ chối kèm lý do — không bịa nội dung"))

# ─── Ghi nhận và trả kết quả ─────────────────────────────────────────────────
B.append(msg(AI, SO, 942, "7. GhiLuotXuLy(nhánh, token, chi phí, độ trễ)"))
B.append(msg(AI, CTRL, 982, "8. câu trả lời kèm trích dẫn", "accent", dash=True))
B.append(msg(CTRL, GD, 1020, "8.1 Đẩy qua WebSocket", "muted", dash=True))
B.append(msg(GD, KH, 1058, "9. Hiển thị câu trả lời và nguồn", "muted", dash=True))

B.append(ghichu(60, 1140, 430, [
    "Bước 7 LUÔN chạy, kể cả khi lượt xử lý",
    "ném lỗi — nếu chỉ ghi ở nhánh thành công",
    "thì báo cáo UC039 thiếu đúng những",
    "trường hợp đáng quan tâm nhất.",
]))

html = trang(
    slug="tuan-tu-chat",
    eyebrow="Chương 4 · Hình 4.10",
    title="Sơ đồ tuần tự — luồng chat của tác tử AI",
    subtitle="Ba lối ra được vẽ ngang hàng chứ không lồng nhau, vì cả ba đều là kết thúc "
             "hợp lệ của một lượt. Hai trong ba lối ra không gọi mô hình ngôn ngữ — đó là "
             "cơ chế giữ chỉ tiêu 55% số lượt không tốn chi phí sinh câu.",
    desc="Sơ đồ tuần tự tám đường đời mô tả một lượt chat: tiếp nhận tin, phân loại ý định, "
         "ba lối ra gồm mẫu câu dựng sẵn, trả lời theo tri thức và từ chối, cuối cùng ghi "
         "lượt xử lý rồi trả kết quả về khung chat.",
    colophon="Nguồn: ai-service/src/ai/orchestrator/turn.py · rag/answerer.py — 29/11/2026",
    vw=VW, vh=VH, body="\n".join(B))
pathlib.Path(__file__).with_name("d10.html").write_text(html, encoding="utf-8")
print("viet d10.html")
