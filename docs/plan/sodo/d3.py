import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib_sodo import (lifeline_nut, msg, msg_self, khung_alt, ghichu, trang,
                      esc, PAPER2, RULE, MUTED, ACCENT)

S = []
VW, VH = 1424, 1110
TOP, BOT = 56, 930

# ── tám đường đời ────────────────────────────────────────────────────────────
KH, WG, JC, AS, AC, PG, LM, KF = 90, 270, 450, 630, 810, 980, 1150, 1320
DUONG = [
    (KH, "Khách",            None,         "user",     "khach"),
    (WG, "web-widget",       ":5174",      "desktop",  "khach"),
    (JC, "java-core",        ":8081",      "server",   "nghiepvu"),
    (AS, "ai-service",       ":8000",      "api",      "ai"),
    (AC, "ai-classify",      ":8083",      "robot",    "suyluan"),
    (PG, "postgres",         "+ pgvector", "database", "dulieu"),
    (LM, "Mô hình ngôn ngữ", "bên ngoài",  "cloud",    "xam"),
    (KF, "Kafka",            "ai.turn.*",  "queue",    "dulieu"),
]

# khung alt vẽ TRƯỚC để nằm dưới các thông điệp
S.append(khung_alt(400, 446, 810, 330, "RẼ NHÁNH THEO ĐỘ TỰ TIN"))
S.append(f'<line x1="400" y1="536" x2="1210" y2="536" stroke="{RULE}" '
         f'stroke-width="1" stroke-dasharray="4,4"/>')
S.append(f'<rect x="408" y="466" width="150" height="13" fill="{PAPER2}"/>')
S.append(f'<text x="414" y="476" class="eyebrow">[ ĐỘ TỰ TIN &lt; 0,65 ]</text>')
S.append(f'<rect x="408" y="544" width="110" height="13" fill="#f5f5f5"/>')
S.append(f'<text x="414" y="554" class="eyebrow">[ ĐỦ TỰ TIN ]</text>')

for x, ten, sub, ic, mau in DUONG:
    S.append(lifeline_nut(x, TOP, BOT, ten, sub, ic, mau))

# ── thông điệp ───────────────────────────────────────────────────────────────
S.append(msg(KH, WG, 196, "gõ câu hỏi"))
S.append(msg(WG, JC, 240, "POST /widget/messages"))
S.append(msg_self(JC, 274, 34, "kiểm hạn mức gói, lưu tin nhắn"))
S.append(msg(JC, AS, 352, "POST /v1/ai/chat"))
S.append(msg(AS, AC, 396, "phân loại ý định"))
S.append(msg(AC, AS, 430, "nhãn + độ tự tin", dash=True))

S.append(msg(AS, JC, 508, "CLARIFY — hỏi lại khách", dash=True))

S.append(msg(AS, PG, 576, "tìm tài liệu: vector + toàn văn"))
S.append(msg(PG, AS, 620, "30 ứng viên mỗi làn", dash=True))
S.append(msg(AS, LM, 664, "sinh câu trả lời kèm ngữ cảnh"))
S.append(msg(LM, AS, 708, "câu trả lời", dash=True))
S.append(msg(AS, JC, 752, "câu trả lời + trích dẫn nguồn", dash=True))

S.append(msg(JC, WG, 808, "phản hồi", dash=True))
S.append(msg(WG, KH, 852, "hiện câu trả lời", dash=True))
S.append(msg(AS, KF, 908, "ai.turn.completed", kieu="accent", dash=True))

S.append(ghichu(640, 942, 680, [
    "Chặng cuối chạy nền — khách KHÔNG phải chờ. Sự kiện chỉ chở số đo",
    "(token, chi phí, độ trễ), không chở nội dung chat: dữ liệu cá nhân theo NĐ 13.",
]))

html = trang(
    slug="luot-chat",
    eyebrow="Chương 4 · Hình 4.3",
    title="Một lượt chat đi qua hệ thống",
    subtitle="Từ lúc khách gõ chữ tới lúc số liệu lên bảng phân tích. Đường đứt là phản hồi "
             "trở về. Nhánh trên của khung rẽ là trường hợp bộ phân loại không đủ tự tin: hệ "
             "thống hỏi lại ngay mà không gọi mô hình ngôn ngữ, nên không phát sinh chi phí. "
             "Cổng vào gateway được lược bớt cho gọn.",
    desc="Sơ đồ tuần tự một lượt chat qua tám thành phần, từ widget tới sự kiện Kafka.",
    colophon="Nguồn: web-widget/src/api.ts · ai-service/src/ai/service.py — 21/11/2026",
    vw=VW, vh=VH, body="\n".join(S))

pathlib.Path(__file__).with_name("d3.html").write_text(html, encoding="utf-8")
print("viet d3.html")
