"""Hình 4.11 — Sơ đồ hoạt động: một lượt hỏi đáp của khách hàng (UC010 · UC022 · UC023 · UC025).

Hai làn bơi: việc của khách hàng và việc của hệ thống. Ba lối ra của lượt xử lý được vẽ
thành ba nhánh rẽ, cùng đổ về một bước ghi nhận duy nhất.

Nguồn: ai-service/src/ai/orchestrator/turn.py · ai-service/src/ai/rag/answerer.py
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib_sodo import ACCENT, INK, LINK, MUTED, PAPER, PAPER2, RULE, esc, noi, trang  # noqa: E402

VW, VH = 1240, 1500
B = []

NEN_VIEC = "rgba(46,90,168,0.10)"


# ─── Hình nguyên thuỷ riêng của sơ đồ hoạt động ──────────────────────────────
def lan(x, y, w, h, ten):
    """Một làn bơi: khung hairline, thanh tiêu đề nền giấy-2 ở trên cùng."""
    return "\n".join([
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="none" '
        f'stroke="{RULE}" stroke-width="1"/>',
        f'<rect x="{x}" y="{y}" width="{w}" height="36" fill="{PAPER2}" '
        f'stroke="{RULE}" stroke-width="1"/>',
        f'<text x="{x + w / 2:.0f}" y="{y + 23}" class="name mid" '
        f'style="fill:{INK};font-size:13px">{esc(ten)}</text>'])


def viec(cx, cy, dong, w=260, h=58):
    """Ô hoạt động: chữ nhật bo góc, nền lam nhạt, chữ căn giữa nhiều dòng."""
    x, y = cx - w / 2, cy - h / 2
    o = [f'<rect x="{x:.0f}" y="{y:.0f}" width="{w}" height="{h}" rx="8" fill="{PAPER}"/>',
         f'<rect x="{x:.0f}" y="{y:.0f}" width="{w}" height="{h}" rx="8" fill="{NEN_VIEC}" '
         f'stroke="{LINK}" stroke-width="1.1"/>']
    y0 = cy - (len(dong) - 1) * 7 + 4
    for i, d in enumerate(dong):
        o.append(f'<text x="{cx:.0f}" y="{y0 + i * 15:.0f}" class="name mid" '
                 f'style="fill:{INK};font-size:11.5px">{esc(d)}</text>')
    return "\n".join(o)


def quyet_dinh(cx, cy, dong, w=190, h=78):
    """Hình thoi rẽ nhánh. Chữ đặt bên trong, nền giấy chắn đường đi phía sau."""
    hw, hh = w / 2, h / 2
    pts = f"{cx},{cy - hh} {cx + hw},{cy} {cx},{cy + hh} {cx - hw},{cy}"
    o = [f'<polygon points="{pts}" fill="{PAPER}"/>',
         f'<polygon points="{pts}" fill="rgba(191,69,32,0.06)" stroke="{ACCENT}" '
         f'stroke-width="1.1"/>']
    y0 = cy - (len(dong) - 1) * 7 + 4
    for i, d in enumerate(dong):
        o.append(f'<text x="{cx:.0f}" y="{y0 + i * 15:.0f}" class="name mid" '
                 f'style="fill:{INK};font-size:11px">{esc(d)}</text>')
    return "\n".join(o)


def bat_dau(cx, cy):
    return f'<circle cx="{cx}" cy="{cy}" r="11" fill="{INK}"/>'


def ket_thuc(cx, cy):
    return "\n".join([
        f'<circle cx="{cx}" cy="{cy}" r="14" fill="none" stroke="{INK}" stroke-width="1.4"/>',
        f'<circle cx="{cx}" cy="{cy}" r="7" fill="{INK}"/>'])


def nhan(x, y, chu):
    """Nhãn điều kiện trên đường rẽ, trên mặt nạ nền giấy."""
    w = len(chu) * 5.6 + 12
    return "\n".join([
        f'<rect x="{x - w / 2:.0f}" y="{y - 10}" width="{w:.0f}" height="14" rx="3" '
        f'fill="{PAPER}"/>',
        f'<text x="{x:.0f}" y="{y:.0f}" class="alabel mid" fill="{MUTED}">{esc(chu)}</text>'])


# ─── Hai làn bơi ─────────────────────────────────────────────────────────────
B.append(lan(50, 50, 290, 1400, "Khách hàng"))
B.append(lan(340, 50, 850, 1400, "Hệ thống"))

KH = 195          # trục giữa làn khách hàng
HT = 560          # trục chính của làn hệ thống
PHU = 1000        # trục phụ: các lối ra không đi tiếp

# ─── Làn khách hàng ──────────────────────────────────────────────────────────
B.append(bat_dau(KH, 150))
B.append(viec(KH, 220, ["Mở khung chat và gửi", "câu hỏi bằng lời tự nhiên"], 240))
B.append(viec(KH, 1215, ["Đọc câu trả lời và", "xem nguồn trích dẫn"], 240))
B.append(viec(KH, 1320, ["Bấm Gặp nhân viên", "nếu chưa thoả mãn"], 240))
B.append(ket_thuc(KH, 1420))

# ─── Làn hệ thống — trục chính ───────────────────────────────────────────────
B.append(viec(HT, 220, ["Tiếp nhận tin nhắn, chuẩn hoá tiếng Việt", "và kiểm tiêm chỉ thị"], 300))
B.append(viec(HT, 320, ["Phân loại ý định bằng mô hình ONNX", "chạy trên CPU"], 300))
B.append(quyet_dinh(HT, 420, ["độ tin cậy", "≥ 0,85 ?"]))
B.append(viec(HT, 530, ["Nhúng câu hỏi, truy hồi lai trong kho", "tri thức, lọc theo tenant_id"], 320))
B.append(quyet_dinh(HT, 645, ["đạt sàn", "liên quan ?"]))
B.append(viec(HT, 760, ["Gọi mô hình ngôn ngữ sinh câu trả lời", "kèm trích dẫn nguồn"], 320))
B.append(viec(HT, 855, ["Hậu kiểm: lọc trích dẫn sai,", "đo độ bám nguồn"], 300))
B.append(quyet_dinh(HT, 955, ["câu có", "bám nguồn ?"]))
B.append(viec(HT, 1060, ["Hiển thị câu trả lời kèm", "nguồn trích dẫn"], 280))
B.append(viec(740, 1150, ["Ghi lượt xử lý: nhánh, token, chi phí, độ trễ"], 340, 50))
B.append(viec(HT, 1320, ["Chuyển hội thoại sang hàng chờ", "nhân viên (UC014)"], 300))

# ─── Làn hệ thống — hai lối ra không gọi mô hình ngôn ngữ ────────────────────
B.append(viec(1050, 420, ["Trả mẫu câu dựng sẵn —", "không gọi mô hình ngôn ngữ"], 200, 64))
B.append(viec(900, 645, ["Trả câu từ chối, ghi vào", "danh sách khoảng trống tri thức"], 200, 64))

# ─── Đường đi ────────────────────────────────────────────────────────────────
B.append(noi([(KH, 161), (KH, 191)]))
B.append(noi([(315, 220), (410, 220)]))
B.append(noi([(HT, 249), (HT, 291)]))
B.append(noi([(HT, 349), (HT, 381)]))

B.append(noi([(655, 420), (950, 420)], "muted"))
B.append(nhan(800, 410, "đúng"))
B.append(noi([(HT, 459), (HT, 501)]))
B.append(nhan(HT, 485, "sai"))

B.append(noi([(HT, 559), (HT, 606)]))
B.append(noi([(655, 645), (800, 645)], "muted"))
B.append(nhan(727, 635, "không đạt"))
B.append(noi([(HT, 684), (HT, 731)]))
B.append(nhan(HT, 710, "đạt"))

B.append(noi([(HT, 789), (HT, 826)]))
B.append(noi([(HT, 884), (HT, 916)]))
B.append(noi([(655, 955), (730, 955), (730, 700), (850, 700), (850, 679)], "muted"))
B.append(nhan(730, 740, "không bám"))
B.append(noi([(HT, 994), (HT, 1031)]))
B.append(nhan(HT, 1018, "có"))

# Ba lối ra cùng đổ về bước ghi nhận
B.append(noi([(HT, 1089), (HT, 1120), (700, 1120), (700, 1126)]))
B.append(noi([(1050, 452), (1050, 1090), (800, 1090), (800, 1126)], "muted"))
B.append(noi([(900, 677), (900, 1065), (770, 1065), (770, 1126)], "muted"))

B.append(noi([(570, 1150), (KH, 1150), (KH, 1187)]))
B.append(noi([(KH, 1244), (KH, 1292)]))
B.append(noi([(315, 1320), (410, 1320)]))
B.append(nhan(362, 1310, "nếu cần"))
B.append(noi([(HT, 1349), (HT, 1395), (KH, 1395), (KH, 1407)]))

html = trang(
    slug="hoat-dong-chat",
    eyebrow="Chương 4 · Hình 4.11",
    title="Sơ đồ hoạt động — một lượt hỏi đáp của khách hàng",
    subtitle="Hai trong ba lối ra kết thúc trước khi chạm tới mô hình ngôn ngữ: mẫu câu dựng "
             "sẵn khi bộ định tuyến đủ tự tin, và câu từ chối khi không tìm được đoạn tài "
             "liệu đủ liên quan. Cả ba lối ra đều đi qua cùng một bước ghi nhận, nên không "
             "lượt nào vắng mặt trong báo cáo chi phí.",
    desc="Sơ đồ hoạt động hai làn bơi mô tả một lượt hỏi đáp: khách gửi câu hỏi, hệ thống "
         "chuẩn hoá và phân loại ý định, rồi rẽ theo ba lối ra là mẫu câu dựng sẵn, câu trả "
         "lời theo tri thức, hoặc câu từ chối; cuối cùng ghi lượt xử lý và cho phép khách "
         "yêu cầu gặp nhân viên.",
    colophon="Nguồn: ai-service/src/ai/orchestrator/turn.py · rag/answerer.py — 29/11/2026",
    vw=VW, vh=VH, body="\n".join(B))
pathlib.Path(__file__).with_name("d11.html").write_text(html, encoding="utf-8")
print("viet d11.html")
