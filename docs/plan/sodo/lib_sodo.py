"""Bộ dựng sơ đồ SVG theo hệ thống "editorial" của cathrynlavery/diagram-design.

Mọi hình học đặt tay trên lưới 4px. Không dùng Mermaid: bố cục tự động của Mermaid
chính là thứ bộ quy tắc đó loại bỏ.
"""

# ─── Bảng màu (skin sáng) ────────────────────────────────────────────────────
PAPER      = "#f5f5f5"
PAPER2     = "#ececec"
INK        = "#2d3142"
INK_STRONG = "#111111"
MUTED      = "#4f5d75"
SOFT       = "#5a6580"
RULE       = "rgba(45,49,66,0.12)"
RULE_SOLID = "#bfc0c0"
ACCENT     = "#bf4520"
ACCENT_TINT= "rgba(191,69,32,0.08)"
LINK       = "#2e5aa8"
WHITE      = "#ffffff"

# ─── Kiểu ô (nền / viền) ─────────────────────────────────────────────────────
KIEU = {
    "focal":    (ACCENT_TINT,            ACCENT,                 1.2, None),
    "backend":  (WHITE,                  INK,                    1.0, None),
    "store":    ("rgba(45,49,66,0.05)",  MUTED,                  1.0, None),
    "external": ("rgba(45,49,66,0.03)",  "rgba(45,49,66,0.30)",  1.0, None),
    "input":    ("rgba(79,93,117,0.10)", SOFT,                   1.0, None),
    "optional": ("rgba(45,49,66,0.02)",  "rgba(45,49,66,0.20)",  1.0, "4,3"),
    "security": ("rgba(191,69,32,0.05)", "rgba(191,69,32,0.50)",  1.0, "4,4"),
}

R_TAG, R_BOX, R_SCOPE = 4, 6, 8


def esc(s):
    return (s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))


# ─── Hình nguyên thuỷ ────────────────────────────────────────────────────────
def scope(x, y, w, h, nhan=None):
    """Khung chứa: viền hairline, bo 8, nhãn eyebrow đặt NGOÀI mép trên."""
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{R_SCOPE}" '
           f'fill="none" stroke="{RULE}" stroke-width="1"/>']
    if nhan:
        out.append(f'<text x="{x}" y="{y - 10}" class="eyebrow">{esc(nhan)}</text>')
    return "\n".join(out)


def box(x, y, w, h, ten, sub=None, tag=None, kieu="backend", icon=None):
    """Ô: mặt nạ giấy chắn mũi tên xuyên qua, rồi ô có kiểu, biểu tượng, tên, phụ đề.

    Có `icon` thì biểu tượng nằm NGAY TRÁI tên, cùng một dòng, và `tag` bị bỏ qua —
    biểu tượng chính là chỗ của thẻ loại. Nhờ vậy chiều cao ô không phải đổi.
    """
    from icons import ve_icon
    fill, stroke, sw, dash = KIEU[kieu]
    d = f' stroke-dasharray="{dash}"' if dash else ""
    o = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{R_BOX}" fill="{PAPER}"/>',
         f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{R_BOX}" fill="{fill}" '
         f'stroke="{stroke}" stroke-width="{sw}"{d}/>']
    cx = x + w / 2

    if icon:
        ny = y + h / 2 - 2 if sub else y + h / 2 + 5
        sy = y + h / 2 + 15 if sub else None
        # Geist 600 ở 12px ≈ 0,60em mỗi ký tự (ngân sách bề rộng chữ của bộ quy tắc)
        rong_ten = len(ten) * 7.0
        bat_dau = cx - (18 + 8 + rong_ten) / 2
        mau_icon = ACCENT if kieu in ("focal", "security") else MUTED
        o.append(ve_icon(icon, bat_dau, ny - 17, 18, mau_icon))
        o.append(f'<text x="{bat_dau + 26:.1f}" y="{ny:.0f}" class="name">{esc(ten)}</text>')
        if sy:
            o.append(f'<text x="{cx:.0f}" y="{sy:.0f}" class="sub mid">{esc(sub)}</text>')
        return "\n".join(o)

    if tag and sub:
        ty, ny, sy = y + 18, y + 38, y + 53
    elif tag:
        ty, ny, sy = y + 18, y + 40, None
    elif sub:
        ty, ny, sy = None, y + 26, y + 43
    else:
        ty, ny, sy = None, y + h / 2 + 4, None
    if tag:
        tw = len(tag) * 5.2 + 12
        o.append(f'<rect x="{cx - tw/2:.0f}" y="{ty - 9}" width="{tw:.0f}" height="13" '
                 f'rx="{R_TAG}" fill="none" stroke="{RULE}" stroke-width="0.8"/>')
        o.append(f'<text x="{cx:.0f}" y="{ty}" class="eyebrow mid">{esc(tag)}</text>')
    o.append(f'<text x="{cx:.0f}" y="{ny:.0f}" class="name mid">{esc(ten)}</text>')
    if sy:
        o.append(f'<text x="{cx:.0f}" y="{sy:.0f}" class="sub mid">{esc(sub)}</text>')
    return "\n".join(o)


def _sgn(a):
    return (a > 0) - (a < 0)


def duong(pts, r=8):
    """Đường gấp khúc VUÔNG GÓC, góc bo bằng cung bán kính r."""
    d = f"M {pts[0][0]} {pts[0][1]}"
    for i in range(1, len(pts) - 1):
        (x0, y0), (x1, y1), (x2, y2) = pts[i - 1], pts[i], pts[i + 1]
        v1 = (_sgn(x1 - x0), _sgn(y1 - y0))
        v2 = (_sgn(x2 - x1), _sgn(y2 - y1))
        rr = min(r, abs(x1 - x0) + abs(y1 - y0), abs(x2 - x1) + abs(y2 - y1)) / 1
        rr = min(r, (abs(x1 - x0) + abs(y1 - y0)) / 2, (abs(x2 - x1) + abs(y2 - y1)) / 2)
        ax, ay = x1 - v1[0] * rr, y1 - v1[1] * rr
        bx, by = x1 + v2[0] * rr, y1 + v2[1] * rr
        d += f" L {ax:.0f} {ay:.0f} Q {x1} {y1} {bx:.0f} {by:.0f}"
    d += f" L {pts[-1][0]} {pts[-1][1]}"
    return d


def noi(pts, kieu="muted", dash=False, nhan=None, nhan_at=None, r=8):
    """Đường nối + đầu mũi tên. nhan: ≤14 ký tự, IN HOA, trên mặt nạ giấy."""
    mau = {"muted": MUTED, "accent": ACCENT, "link": LINK}[kieu]
    mk = {"muted": "arrow", "accent": "arrow-accent", "link": "arrow-link"}[kieu]
    d = ' stroke-dasharray="5,4"' if dash else ""
    o = [f'<path d="{duong(pts, r)}" fill="none" stroke="{mau}" stroke-width="1"'
         f'{d} marker-end="url(#{mk})"/>']
    if nhan:
        lx, ly = nhan_at
        w = len(nhan) * 5.0 + 10
        o.append(f'<rect x="{lx - w/2:.0f}" y="{ly - 9}" width="{w:.0f}" height="12" '
                 f'fill="{PAPER}"/>')
        o.append(f'<text x="{lx}" y="{ly}" class="alabel mid" fill="{mau}">{esc(nhan)}</text>')
    return "\n".join(o)


def legend(x, y, w, muc):
    """Dải chú giải NẰM DƯỚI sơ đồ, không bao giờ nằm trong."""
    o = [f'<line x1="{x}" y1="{y}" x2="{x + w}" y2="{y}" stroke="rgba(45,49,66,0.10)" '
         f'stroke-width="0.8"/>',
         f'<text x="{x}" y="{y + 22}" class="eyebrow">LEGEND</text>']
    cx = x + 74
    for mau, nhan in muc:
        o.append(f'<rect x="{cx}" y="{y + 13}" width="12" height="12" rx="3" '
                 f'fill="{mau[0]}" stroke="{mau[1]}" stroke-width="1"/>')
        o.append(f'<text x="{cx + 18}" y="{y + 22}" class="sub">{esc(nhan)}</text>')
        cx += 30 + len(nhan) * 5.2 + 26
    return "\n".join(o)


# ─── Trang ───────────────────────────────────────────────────────────────────
MARKERS = f"""
<marker id="arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
  <polygon points="0 0, 8 3, 0 6" fill="{MUTED}"/></marker>
<marker id="arrow-accent" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
  <polygon points="0 0, 8 3, 0 6" fill="{ACCENT}"/></marker>
<marker id="arrow-link" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
  <polygon points="0 0, 8 3, 0 6" fill="{LINK}"/></marker>
"""

TRANG = """<!doctype html>
<html lang="vi" translate="no"><head><meta charset="utf-8">
<meta name="google" content="notranslate"><title>sodo</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
  html,body{{margin:0;padding:0;background:{paper};}}
  body{{font-family:'Geist',system-ui,sans-serif;color:{ink};padding:16px;}}
  .eyebrow-h{{font-family:'Geist Mono',monospace;font-size:8px;font-weight:500;
    letter-spacing:.18em;text-transform:uppercase;color:{soft};margin:0 0 6px;}}
  h1{{font-family:'Instrument Serif',serif;font-size:1.75rem;font-weight:400;
    margin:0 0 4px;line-height:1.2;color:{ink};}}
  .subtitle{{font-family:'Geist',sans-serif;font-size:13px;color:{muted};
    margin:0 0 26px;max-width:62ch;line-height:1.5;}}
  svg{{display:block;}}
  text{{font-family:'Geist',sans-serif;fill:{ink};}}
  .mid{{text-anchor:middle;}}
  .name{{font-size:15px;font-weight:600;}}
  .sub{{font-family:'Geist Mono',monospace;font-size:11px;font-weight:400;fill:{soft};}}
  .eyebrow{{font-family:'Geist Mono',monospace;font-size:10px;font-weight:500;
    letter-spacing:.18em;text-transform:uppercase;fill:{soft};}}
  .alabel{{font-family:'Geist Mono',monospace;font-size:10px;font-weight:400;
    letter-spacing:.06em;}}
  .colophon{{font-family:'Geist Mono',monospace;font-size:9px;color:{soft};
    border-top:1px solid {rule};padding-top:10px;margin-top:28px;}}
</style></head>
<body class="notranslate">
<svg role="img" aria-labelledby="{slug}-title {slug}-desc"
     viewBox="0 0 {vw} {vh}" width="{vw}" height="{vh}">
  <title id="{slug}-title">{title}</title>
  <desc id="{slug}-desc">{desc}</desc>
  <defs>{markers}</defs>
  <rect x="0" y="0" width="{vw}" height="{vh}" fill="{paper}"/>
  {body}
</svg>

<div id="stt" style="position:fixed;left:2px;bottom:2px;font-size:9px;color:{paper}">RENDER_OK</div>
</body></html>
"""


def trang(slug, eyebrow, title, subtitle, desc, colophon, vw, vh, body):
    return TRANG.format(slug=slug, eyebrow=esc(eyebrow), title=esc(title),
                        subtitle=esc(subtitle), desc=esc(desc), colophon=esc(colophon),
                        vw=vw, vh=vh, body=body, markers=MARKERS,
                        paper=PAPER, ink=INK, muted=MUTED, soft=SOFT, rule=RULE)


# ─── Sơ đồ tuần tự ───────────────────────────────────────────────────────────
def lifeline(x, y_top, y_bot, ten, sub=None, w=150, kieu="backend", icon=None):
    """Ô tác nhân ở đầu + đường đời nét đứt mảnh chạy xuống."""
    o = [f'<line x1="{x}" y1="{y_top + 58}" x2="{x}" y2="{y_bot}" stroke="{RULE_SOLID}" '
         f'stroke-width="0.8" stroke-dasharray="3,4"/>']
    o.append(box(x - w // 2, y_top, w, 58, ten, sub, None, kieu, icon))
    return "\n".join(o)


def msg(x1, x2, y, nhan, kieu="muted", dash=False):
    """Thông điệp ngang giữa hai đường đời. Nhãn đặt TRÊN đường, có mặt nạ giấy."""
    mau = {"muted": MUTED, "accent": ACCENT, "link": LINK}[kieu]
    mk = {"muted": "arrow", "accent": "arrow-accent", "link": "arrow-link"}[kieu]
    d = ' stroke-dasharray="5,4"' if dash else ""
    cx = (x1 + x2) / 2
    w = len(nhan) * 5.0 + 12
    return "\n".join([
        f'<line x1="{x1}" y1="{y}" x2="{x2}" y2="{y}" stroke="{mau}" stroke-width="1"'
        f'{d} marker-end="url(#{mk})"/>',
        f'<rect x="{cx - w/2:.0f}" y="{y - 21}" width="{w:.0f}" height="13" fill="{PAPER}"/>',
        f'<text x="{cx:.0f}" y="{y - 11}" class="alabel mid" fill="{mau}">{esc(nhan)}</text>'])


def msg_self(x, y, h, nhan):
    """Thông điệp tự gọi: móc vuông bên phải đường đời."""
    o = [f'<path d="{duong([(x, y), (x + 38, y), (x + 38, y + h), (x + 4, y + h)], r=6)}" '
         f'fill="none" stroke="{MUTED}" stroke-width="1" marker-end="url(#arrow)"/>',
         f'<text x="{x + 48}" y="{y + h/2 + 3:.0f}" class="alabel" fill="{MUTED}">{esc(nhan)}</text>']
    return "\n".join(o)


def khung_alt(x, y, w, h, nhan_dk):
    """Khung alt của sơ đồ tuần tự: viền hairline + thẻ điều kiện ở góc trên trái."""
    tw = len(nhan_dk) * 5.2 + 16
    return "\n".join([
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{R_SCOPE}" fill="none" '
        f'stroke="{RULE}" stroke-width="1"/>',
        f'<rect x="{x}" y="{y}" width="{tw:.0f}" height="16" rx="{R_TAG}" fill="{PAPER2}"/>',
        f'<text x="{x + 8}" y="{y + 11}" class="eyebrow">{esc(nhan_dk)}</text>'])


def ghichu(x, y, w, dong):
    """Chú thích nhiều dòng trên nền giấy-2, bo 6, không đổ bóng."""
    h = 14 + 15 * len(dong)
    o = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{R_BOX}" fill="{PAPER2}" '
         f'stroke="{RULE}" stroke-width="1"/>']
    for i, d in enumerate(dong):
        o.append(f'<text x="{x + 12}" y="{y + 22 + 15 * i}" class="sub">{esc(d)}</text>')
    return "\n".join(o)


# ─── Kiểu "sơ đồ kiến trúc đám mây": huy hiệu màu + nhãn bên dưới ────────────
# Bảng màu chọn đủ đậm để biểu tượng trắng bên trong đạt tương phản đọc được.
MAU = {
    "khach":   "#6D28D9",   # tím   — người dùng, giao diện
    "cong":    "#C2410C",   # cam   — cổng vào
    "nghiepvu":"#1D4ED8",   # lam   — nghiệp vụ
    "ai":      "#047857",   # lục   — dịch vụ AI
    "suyluan": "#0E7490",   # ngọc  — mô hình suy luận
    "dulieu":  "#3730A3",   # chàm  — lưu trữ
    "canhbao": "#B91C1C",   # đỏ    — cổng chặn, cảnh báo
    "xam":     "#475569",   # xám   — bên ngoài
}


def nut(cx, cy, ten, sub=None, icon=None, mau="nghiepvu", canh=48):
    """Một thành phần: huy hiệu vuông bo góc tô màu, biểu tượng TRẮNG bên trong,
    tên nằm dưới huy hiệu. Mỏ neo cho đường nối là bốn cạnh của huy hiệu."""
    from icons import ve_icon
    m = MAU.get(mau, mau)
    r = canh / 2
    o = [f'<rect x="{cx - r}" y="{cy - r}" width="{canh}" height="{canh}" rx="10" '
         f'fill="{m}"/>']
    if icon:
        cach = canh * 0.56
        o.append(ve_icon(icon, cx - cach / 2, cy - cach / 2, cach, "#ffffff"))
    o.append(f'<text x="{cx}" y="{cy + r + 18}" class="name mid" style="paint-order:stroke;stroke:{PAPER};stroke-width:4px;stroke-linejoin:round">{esc(ten)}</text>')
    if sub:
        o.append(f'<text x="{cx}" y="{cy + r + 33}" class="sub mid" style="paint-order:stroke;stroke:{PAPER};stroke-width:4px;stroke-linejoin:round">{esc(sub)}</text>')
    return "\n".join(o)


def vung(x, y, w, h, nhan, mau="xam"):
    """Vùng gom nhóm: nền tô rất nhạt, viền cùng tông, thẻ nhãn ở góc trên trái."""
    m = MAU.get(mau, mau)
    tw = len(nhan) * 8.0 + 30
    return "\n".join([
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="{m}" '
        f'fill-opacity="0.05" stroke="{m}" stroke-opacity="0.35" stroke-width="1"/>',
        f'<rect x="{x + 14}" y="{y - 9}" width="{tw:.0f}" height="18" rx="5" fill="{m}"/>',
        f'<text x="{x + 28}" y="{y + 4}" class="eyebrow" style="fill:#ffffff">{esc(nhan)}</text>'])


def noi_mau(pts, mau="#475569", dash=False, nhan=None, nhan_at=None, r=10):
    """Đường nối tô theo màu tự chọn — dùng cho sơ đồ kiểu đám mây."""
    import re as _re
    mid = "arrow-" + _re.sub(r"[^0-9a-z]", "", mau.lower())
    d = ' stroke-dasharray="6,5"' if dash else ""
    o = [f'<defs><marker id="{mid}" markerWidth="8" markerHeight="6" refX="7" refY="3" '
         f'orient="auto"><polygon points="0 0, 8 3, 0 6" fill="{mau}"/></marker></defs>',
         f'<path d="{duong(pts, r)}" fill="none" stroke="{mau}" stroke-width="1.6"'
         f'{d} marker-end="url(#{mid})"/>']
    if nhan:
        lx, ly = nhan_at
        w = len(nhan) * 5.0 + 12
        o.append(f'<rect x="{lx - w/2:.0f}" y="{ly - 10}" width="{w:.0f}" height="13" '
                 f'rx="3" fill="{PAPER}"/>')
        o.append(f'<text x="{lx}" y="{ly}" class="alabel mid" fill="{mau}">{esc(nhan)}</text>')
    return "\n".join(o)


def lifeline_nut(x, y_top, y_bot, ten, sub=None, icon=None, mau="nghiepvu"):
    """Đường đời của sơ đồ tuần tự, đầu là huy hiệu màu thay cho ô chữ."""
    bat_dau = y_top + 96
    return "\n".join([
        f'<line x1="{x}" y1="{bat_dau}" x2="{x}" y2="{y_bot}" stroke="{RULE_SOLID}" '
        f'stroke-width="0.8" stroke-dasharray="3,4"/>',
        nut(x, y_top + 24, ten, sub, icon, mau)])


# ─── Ô thực thể cho sơ đồ lớp dữ liệu ────────────────────────────────────────
def bang(x, y, w, ten, cot, mau="nghiepvu", mo=False):
    """Một bảng: thanh tiêu đề tô màu, bên dưới là danh sách cột.

    cot: list (dau, ten_cot, kieu) với dau ∈ {"PK","FK","↗",""} — "↗" là tham chiếu
    LOGIC sang làn kia, cố tình không có khoá ngoại (ADR-0002).
    mo = True: vẽ mờ, dạng nét đứt — bảng của làn kia, chỉ để chỉ chỗ.
    """
    m = MAU.get(mau, mau)
    DONG, DAU = 17, 30
    h = DAU + len(cot) * DONG + 10
    op = ' stroke-dasharray="5,4" opacity="0.55"' if mo else ""
    o = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="#ffffff" '
         f'stroke="{m}" stroke-width="1.2"{op}/>',
         f'<path d="M {x} {y+DAU} V {y+8} a 8 8 0 0 1 8 -8 H {x+w-8} a 8 8 0 0 1 8 8 '
         f'V {y+DAU} Z" fill="{m}"{op}/>',
         f'<text x="{x+w/2:.0f}" y="{y+19}" class="name mid" style="fill:#ffffff;'
         f'font-size:13px">{esc(ten)}</text>']
    for i, (dau, tc, kieu) in enumerate(cot):
        yy = y + DAU + 13 + i * DONG
        if dau:
            mau_dau = ACCENT if dau == "↗" else m
            o.append(f'<text x="{x+9}" y="{yy}" class="sub" style="fill:{mau_dau};'
                     f'font-weight:500">{esc(dau)}</text>')
        o.append(f'<text x="{x+32}" y="{yy}" class="sub" style="fill:{INK}">{esc(tc)}</text>')
        o.append(f'<text x="{x+w-9}" y="{yy}" class="sub" style="text-anchor:end">'
                 f'{esc(kieu)}</text>')
    return "\n".join(o)


def cao_bang(cot):
    """Chiều cao của ô bảng — để tính toạ độ mỏ neo mà không phải đoán."""
    return 30 + len(cot) * 17 + 10
