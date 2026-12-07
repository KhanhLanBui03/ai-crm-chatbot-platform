# -*- coding: utf-8 -*-
"""Sinh ba so do .drawio tu ba hinh HTML da co, giu NGUYEN bo cuc:

    d2.html  Cach ly du lieu giua cac doanh nghiep  -> sketch-cach-ly-tenant.drawio
    d3.html  Mot luot chat di qua he thong          -> sketch-luot-chat.drawio
    d4.html  Bo phan loai y dinh ba tang            -> sketch-router-ba-tang.drawio

Phong cach: VUONG VAN — duong thang, goc vuong, KHONG bat che do sketch/jiggle
cua draw.io (net rung nhin ra ve may ve nguech ngoac, khong phai thu can). Chat
"ve tay" chi den tu font chu viet tay Patrick Hand (font nay CO bo ky tu tieng
Viet, kiem bang fonts.googleapis.com/css2).

Huy hieu: o vuong bo goc TO DAC mau, bieu tuong TRANG ben trong — giong ba hinh goc.
Nhan chu nam duoi huy hieu, co nen cung mau nen vung nen mui ten di qua khong cat chu.

Chay:  python docs/plan/sodo/tao_drawio_sketch.py
"""
import base64
import pathlib
import sys
from xml.sax.saxutils import escape

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from icons import ICON  # noqa: E402

RA = pathlib.Path(__file__).parent / "drawio"

# ── bang mau: lay thang tu lib_sodo.MAU, them nen nhat cho khung vung ────────
MAU = {
    "khach":    ("#6D28D9", "#F5F2FD"),   # tim   — nguoi dung, giao dien
    "cong":     ("#C2410C", "#FEF6F0"),   # cam   — cong vao
    "nghiepvu": ("#1D4ED8", "#F1F5FE"),   # lam   — nghiep vu
    "ai":       ("#047857", "#F0FBF6"),   # luc   — dich vu AI
    "suyluan":  ("#0E7490", "#F0FAFC"),   # ngoc  — mo hinh suy luan
    "dulieu":   ("#3730A3", "#F2F2FB"),   # cham  — luu tru
    "canhbao":  ("#B91C1C", "#FEF4F4"),   # do    — cong chan, canh bao
    "xam":      ("#475569", "#F4F6F8"),   # xam   — ben ngoai
}
GIAY = "#FFFFFF"     # nen trang
PHU = "#64748B"      # chu phu chu
NET = "#CBD5E1"      # duong doi (lifeline) cua so do tuan tu

FONT = ("fontFamily=Patrick Hand;"
        "fontSource=https%3A%2F%2Ffonts.googleapis.com%2Fcss%3Ffamily%3DPatrick%2BHand;")

CANH = 50            # canh huy hieu vuong
NUA = CANH // 2
RONG_NHAN = 200      # be ngang toi da cua nhan chu duoi huy hieu


# ── tien ich ────────────────────────────────────────────────────────────────
def anh_icon(slug):
    """Bieu tuong Tabler 24x24 net TRANG, nhung thang vao style duoi dang base64."""
    paths = "".join('<path d="%s"/>' % d for d in ICON[slug])
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" '
           'viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" '
           'stroke-linecap="round" stroke-linejoin="round">%s</svg>' % paths)
    return "data:image/svg+xml," + base64.b64encode(svg.encode("utf-8")).decode("ascii")


def nhan(ten, sub=None):
    v = '<b>%s</b>' % escape(ten)
    if sub:
        v += '<br><span style="font-size:11px;color:%s">%s</span>' % (PHU, escape(sub))
    return v


def o(_id, x, y, w, h, style, value=""):
    return ('<mxCell id="%s" value="%s" style="%s" vertex="1" parent="1">'
            '<mxGeometry x="%g" y="%g" width="%g" height="%g" as="geometry"/></mxCell>'
            % (_id, escape(value, {'"': "&quot;"}), style, x, y, w, h))


def nut(_id, cx, cy, ten, sub=None, icon=None, mau="nghiepvu", nen_nhan=GIAY):
    """Mot thanh phan: huy hieu vuong to dac mau, bieu tuong trang o giua, ten nam duoi.
    `cx`, `cy` la TAM huy hieu — dung he toa do cua lib_sodo de giu nguyen bo cuc.
    `nen_nhan` phai trung mau nen phia sau, de mui ten di qua khong cat chu."""
    net = MAU[mau][0]
    style = (("rounded=1;arcSize=22;whiteSpace=wrap;html=1;%s"
              "fillColor=%s;strokeColor=none;fontColor=#0F172A;fontSize=13;"
              "verticalLabelPosition=bottom;verticalAlign=top;labelPosition=center;"
              "align=center;spacingTop=5;labelWidth=%d;labelBackgroundColor=%s;")
             % (FONT, net, RONG_NHAN, nen_nhan))
    out = [o(_id, cx - NUA, cy - NUA, CANH, CANH, style, nhan(ten, sub))]
    if icon:
        out.append(
            '<mxCell id="%s_ic" value="" style="shape=image;html=1;imageAspect=0;'
            'aspect=fixed;image=%s" vertex="1" parent="%s">'
            '<mxGeometry x="12" y="12" width="26" height="26" as="geometry"/></mxCell>'
            % (_id, anh_icon(icon), _id))
    return "\n".join(out)


def vung(_id, x, y, w, h, tieu_de, mau):
    """Khung nen co nhan goc tren-trai. Khong phai container — keo nut ra vao tu do."""
    net, nen = MAU[mau]
    style = (("rounded=1;arcSize=3;whiteSpace=wrap;html=1;%s"
              "fillColor=%s;strokeColor=%s;strokeWidth=1.5;dashed=1;dashPattern=8 5;"
              "verticalAlign=top;align=left;spacingTop=6;spacingLeft=12;fontStyle=1;"
              "fontSize=12;fontColor=%s;") % (FONT, nen, net, net))
    return o(_id, x, y, w, h, style, tieu_de.upper())


def cung(_id, src, tgt, mau, nhan_="", exit_=None, entry=None, diem=None, nen_nhan=GIAY):
    """Mui ten goc vuong noi hai o (theo id). `exit_`/`entry` la (x, y) tuong doi 0..1."""
    st = ("edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;jettySize=12;"
          "strokeColor=%s;strokeWidth=2;endArrow=blockThin;endFill=1;"
          "fontSize=11;fontColor=%s;labelBackgroundColor=%s;%s"
          % (mau, mau, nen_nhan, FONT))
    if exit_:
        st += "exitX=%g;exitY=%g;exitDx=0;exitDy=0;" % exit_
    if entry:
        st += "entryX=%g;entryY=%g;entryDx=0;entryDy=0;" % entry
    g = ""
    if diem:
        g = ("<Array as=\"points\">"
             + "".join('<mxPoint x="%g" y="%g"/>' % p for p in diem) + "</Array>")
    return ('<mxCell id="%s" value="%s" style="%s" edge="1" parent="1" source="%s" target="%s">'
            '<mxGeometry relative="1" as="geometry">%s</mxGeometry></mxCell>'
            % (_id, escape(nhan_), st, src, tgt, g))


def cung_diem(_id, p1, p2, mau, nhan_="", dash=False, diem=None, muiten=True):
    """Mui ten tu diem toi diem — dung cho so do tuan tu."""
    st = ("edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;strokeColor=%s;strokeWidth=1.8;"
          "endArrow=%s;endFill=1;fontSize=11;fontColor=#334155;verticalAlign=bottom;"
          "labelBackgroundColor=%s;%s%s"
          % (mau, "blockThin" if muiten else "none", GIAY, FONT,
             "dashed=1;dashPattern=6 4;" if dash else ""))
    g = ""
    if diem:
        g = ("<Array as=\"points\">"
             + "".join('<mxPoint x="%g" y="%g"/>' % p for p in diem) + "</Array>")
    return ('<mxCell id="%s" value="%s" style="%s" edge="1" parent="1">'
            '<mxGeometry relative="1" as="geometry">%s'
            '<mxPoint x="%g" y="%g" as="sourcePoint"/>'
            '<mxPoint x="%g" y="%g" as="targetPoint"/></mxGeometry></mxCell>'
            % (_id, escape(nhan_), st, g, p1[0], p1[1], p2[0], p2[1]))


def chu(_id, x, y, w, h, noi_dung, co=12, mau="#334155", dam=False, canh="left"):
    style = ("text;html=1;whiteSpace=wrap;%salign=%s;verticalAlign=top;fontSize=%d;"
             "fontColor=%s;%s" % (FONT, canh, co, mau, "fontStyle=1;" if dam else ""))
    return o(_id, x, y, w, h, style, noi_dung)


def tieu_de(ten, phu_de, nguon, w):
    """Khoi tieu de o dinh trang. Chiem y = 20..150."""
    return "\n".join([
        chu("tde", 40, 20, w - 80, 36, ten, co=22, mau="#0F172A", dam=True),
        chu("tde_sub", 40, 60, w - 80, 66, phu_de, co=13, mau=PHU),
        chu("tde_ng", 40, 126, w - 80, 20, nguon, co=11, mau="#94A3B8"),
    ])


def trang(ten_tep, than, w, h):
    xml = ('<mxfile host="app.diagrams.net">'
           '<diagram name="%s">'
           '<mxGraphModel dx="1400" dy="900" grid="0" gridSize="10" guides="1" '
           'tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" '
           'pageWidth="%d" pageHeight="%d" background="#FFFFFF" math="0" shadow="0">'
           '<root><mxCell id="0"/><mxCell id="1" parent="0"/>\n%s\n'
           '</root></mxGraphModel></diagram></mxfile>'
           % (escape(ten_tep), w, h, than))
    p = RA / (ten_tep + ".drawio")
    p.write_text(xml, encoding="utf-8")
    print("viet", p.name, len(xml), "byte")


# ── Hinh 4.2 — cach ly du lieu giua cac doanh nghiep ────────────────────────
def so_do_cach_ly():
    DY = 40                       # chua cho khoi tieu de
    NEN1 = MAU["nghiepvu"][1]     # nen vung "duong chay that"
    NEN2 = MAU["canhbao"][1]      # nen vung "khi quen SET LOCAL"
    B = [tieu_de(
        "Cách ly dữ liệu giữa các doanh nghiệp",
        "Hai doanh nghiệp gửi đúng một câu lệnh SQL giống hệt nhau và nhận về hai tập dữ liệu "
        "khác nhau. Việc lọc nằm ở tầng cơ sở dữ liệu chứ không ở tầng ứng dụng — nên quên lọc "
        "thì không rò rỉ, mà trả về rỗng.",
        "Nguồn: ADR-0001 · TenantTransactionScope.java", 1220)]

    B.append(vung("z1", 40, 150 + DY, 760, 700, "Đường chạy thật", "nghiepvu"))
    B.append(vung("z2", 850, 420 + DY, 310, 300, "Khi quên SET LOCAL", "canhbao"))

    n = lambda i, cx, cy, *a, **k: B.append(nut(i, cx, cy + DY, *a, **k))
    n("a",  220, 230, "Doanh nghiệp A", "JWT đã xác thực", "user", "khach", NEN1)
    n("b",  600, 230, "Doanh nghiệp B", "JWT đã xác thực", "user", "khach", NEN1)
    n("jc", 410, 370, "java-core lấy tenant_id",
      "từ ngữ cảnh đã xác thực, không từ thân yêu cầu", "key", "nghiepvu", NEN1)
    n("sa", 220, 510, "SET LOCAL = A", "rồi SELECT * FROM contacts", "database", "nghiepvu", NEN1)
    n("sb", 600, 510, "SET LOCAL = B", "rồi SELECT * FROM contacts", "database", "nghiepvu", NEN1)
    n("rls", 410, 650, "Chính sách RLS trong PostgreSQL",
      "tenant_id = current_setting('app.tenant_id')", "shield", "canhbao", NEN1)
    n("oa", 220, 790, "Chỉ các dòng của A", None, "file", "dulieu", NEN1)
    n("ob", 600, 790, "Chỉ các dòng của B", None, "file", "dulieu", NEN1)
    n("e1", 1005, 500, "app.tenant_id rỗng", None, "alert", "xam", NEN2)
    n("e2", 1005, 650, "Trả về 0 dòng", "hỏng thì hỏng an toàn", "lock", "canhbao", NEN2)

    TIM, LAM, DO = MAU["khach"][0], MAU["nghiepvu"][0], MAU["canhbao"][0]
    e = lambda *a, **k: B.append(cung(*a, nen_nhan=NEN1, **k))
    e("c1", "a", "jc", TIM, exit_=(0.5, 1), entry=(0.25, 0))
    e("c2", "b", "jc", TIM, exit_=(0.5, 1), entry=(0.75, 0))
    e("c3", "jc", "sa", LAM, exit_=(0.25, 1), entry=(0.5, 0))
    e("c4", "jc", "sb", LAM, exit_=(0.75, 1), entry=(0.5, 0))
    e("c5", "sa", "rls", LAM, exit_=(0.5, 1), entry=(0.25, 0))
    e("c6", "sb", "rls", LAM, exit_=(0.5, 1), entry=(0.75, 0))
    e("c7", "rls", "oa", DO, exit_=(0.25, 1), entry=(0.5, 0))
    e("c8", "rls", "ob", DO, exit_=(0.75, 1), entry=(0.5, 0))
    B.append(cung("c9", "e1", "e2", DO, exit_=(0.5, 1), entry=(0.5, 0), nen_nhan=NEN2))

    trang("sketch-cach-ly-tenant", "\n".join(B), 1220, 940)


# ── Hinh 4.4 — bo phan loai y dinh ba tang ──────────────────────────────────
def so_do_router():
    DY = 40
    NEN_Z = MAU["canhbao"][1]
    B = [tieu_de(
        "Bộ phân loại ý định ba tầng",
        "Mỗi tin nhắn đi qua bộ phân loại trước mọi xử lý khác, để chọn nhánh rẻ nhất mà vẫn đủ "
        "đúng. Điểm thiết kế đáng chú ý là tầng ba: khi không đủ tự tin, hệ thống hỏi lại khách "
        "thay vì đoán bừa — một câu trả lời sai tốn kém hơn một câu hỏi lại.",
        "Nguồn: docs/report/bao-cao-uc022-router.md §3 · ADR-0019", 1140)]

    B.append(vung("z1", 620, 560 + DY, 460, 300, "Không đủ tự tin", "canhbao"))

    n = lambda i, cx, cy, *a, **k: B.append(nut(i, cx, cy + DY, *a, **k))
    n("q",   430,  90, "Câu của khách", None, "user", "khach")
    n("t1",  430, 230, "Tầng 1 — luật từ khoá", "khớp mẫu, không cần mô hình",
      "search", "nghiepvu")
    n("nl",  150, 380, "Nhãn ý định", "độ tự tin 0,93 – 0,98", "file", "dulieu")
    n("t2",  430, 380, "Tầng 2 — hồi quy logistic", "ONNX INT8 trên CPU · 1.024 chiều",
      "robot", "suyluan")
    n("ng",  430, 530, "Ngưỡng τ = 0,65", None, "monitoring", "cong")
    n("nm",  430, 680, "Nhãn của mô hình", None, "file", "dulieu")
    n("t3",  850, 650, "Tầng 3 — bỏ phiếu trắng", "không đoán bừa", "alert", "canhbao", NEN_Z)
    n("cl",  850, 800, "CLARIFY — hỏi lại khách", "không gọi mô hình ngôn ngữ",
      "sync", "canhbao", NEN_Z)
    n("br",  290, 830, "Chọn 1 trong 7 nhánh xử lý", None, "git-branch", "ai")

    TIM, LAM, NGOC = MAU["khach"][0], MAU["nghiepvu"][0], MAU["suyluan"][0]
    CAM, DO, LUC = MAU["cong"][0], MAU["canhbao"][0], MAU["ai"][0]
    B.append(cung("r1", "q", "t1", TIM, exit_=(0.5, 1), entry=(0.5, 0)))
    B.append(cung("r2", "t1", "nl", LAM, "khớp luật", exit_=(0, 0.5), entry=(0.5, 0),
                  diem=[(150, 270 + DY)]))
    B.append(cung("r3", "t1", "t2", LAM, "không khớp", exit_=(0.5, 1), entry=(0.5, 0)))
    B.append(cung("r4", "t2", "ng", NGOC, exit_=(0.5, 1), entry=(0.5, 0)))
    B.append(cung("r5", "ng", "nm", CAM, "đạt", exit_=(0.5, 1), entry=(0.5, 0)))
    B.append(cung("r6", "ng", "t3", DO, "không đạt", exit_=(1, 0.5), entry=(0.5, 0),
                  diem=[(850, 530 + DY)]))
    B.append(cung("r7", "t3", "cl", DO, exit_=(0.5, 1), entry=(0.5, 0), nen_nhan=NEN_Z))
    B.append(cung("r8", "nl", "br", LUC, exit_=(0.5, 1), entry=(0, 0.5),
                  diem=[(150, 830 + DY)]))
    B.append(cung("r9", "nm", "br", LUC, exit_=(0.5, 1), entry=(0.5, 0),
                  diem=[(430, 772 + DY), (290, 772 + DY)]))

    trang("sketch-router-ba-tang", "\n".join(B), 1140, 930)


# ── Hinh 4.3 — mot luot chat di qua he thong (so do tuan tu) ────────────────
def so_do_luot_chat():
    DY = 90
    TOP, BOT = 140 + DY, 930 + DY
    B = [tieu_de(
        "Một lượt chat đi qua hệ thống",
        "Từ lúc khách gõ chữ tới lúc số liệu lên bảng phân tích. Đường đứt là phản hồi trở về. "
        "Nhánh trên của khung rẽ là trường hợp bộ phân loại không đủ tự tin: hệ thống hỏi lại "
        "ngay mà không gọi mô hình ngôn ngữ, nên không phát sinh chi phí. Cổng vào gateway "
        "được lược bớt cho gọn.",
        "Nguồn: web-widget/src/api.ts · ai-service/src/ai/service.py", 1424)]

    KH, WG, JC, AS, AC, PG, LM, KF = 110, 290, 470, 650, 830, 1000, 1170, 1340
    DUONG = [
        (KH, "kh", "Khách",            None,         "user",     "khach"),
        (WG, "wg", "web-widget",       ":5174",      "desktop",  "khach"),
        (JC, "jc", "java-core",        ":8081",      "server",   "nghiepvu"),
        (AS, "as", "ai-service",       ":8000",      "api",      "ai"),
        (AC, "ac", "ai-classify",      ":8083",      "robot",    "suyluan"),
        (PG, "pg", "postgres",         "+ pgvector", "database", "dulieu"),
        (LM, "lm", "Mô hình ngôn ngữ", "bên ngoài",  "cloud",    "xam"),
        (KF, "kf", "Kafka",            "ai.turn.*",  "queue",    "dulieu"),
    ]

    # khung re nhanh ve TRUOC de nam duoi cac thong diep
    B.append('<mxCell id="alt" value="RẼ NHÁNH THEO ĐỘ TỰ TIN" style="rounded=0;html=1;%s'
             'fillColor=none;strokeColor=#CBD5E1;strokeWidth=1.5;verticalAlign=top;'
             'align=left;spacingTop=4;spacingLeft=10;fontSize=11;fontColor=#64748B;'
             'fontStyle=1;" vertex="1" parent="1">'
             '<mxGeometry x="420" y="%g" width="810" height="330" as="geometry"/></mxCell>'
             % (FONT, 446 + DY))
    B.append(cung_diem("altchia", (420, 536 + DY), (1230, 536 + DY), "#CBD5E1",
                       dash=True, muiten=False))
    B.append(chu("altl1", 430, 464 + DY, 200, 18, "[ ĐỘ TỰ TIN &lt; 0,65 ]",
                 co=11, mau="#64748B", dam=True))
    B.append(chu("altl2", 430, 542 + DY, 200, 18, "[ ĐỦ TỰ TIN ]",
                 co=11, mau="#64748B", dam=True))

    for x, i, ten, sub, ic, mau in DUONG:
        B.append(nut(i, x, 36 + DY, ten, sub, ic, mau))
        B.append(cung_diem("ll_" + i, (x, TOP), (x, BOT), NET, dash=True, muiten=False))

    def m(i, a, b, y, nhan_, dash=False):
        B.append(cung_diem(i, (a, y + DY), (b, y + DY), "#334155", nhan_, dash))

    m("m1",  KH, WG, 196, "gõ câu hỏi")
    m("m2",  WG, JC, 240, "POST /widget/messages")
    B.append(cung_diem("m3", (JC, 274 + DY), (JC, 310 + DY), "#334155",
                       "kiểm hạn mức gói, lưu tin nhắn",
                       diem=[(JC + 44, 274 + DY), (JC + 44, 310 + DY)]))
    m("m4",  JC, AS, 352, "POST /v1/ai/chat")
    m("m5",  AS, AC, 396, "phân loại ý định")
    m("m6",  AC, AS, 430, "nhãn + độ tự tin", dash=True)
    m("m7",  AS, JC, 508, "CLARIFY — hỏi lại khách", dash=True)
    m("m8",  AS, PG, 576, "tìm tài liệu: vector + toàn văn")
    m("m9",  PG, AS, 620, "30 ứng viên mỗi làn", dash=True)
    m("m10", AS, LM, 664, "sinh câu trả lời kèm ngữ cảnh")
    m("m11", LM, AS, 708, "câu trả lời", dash=True)
    m("m12", AS, JC, 752, "câu trả lời + trích dẫn nguồn", dash=True)
    m("m13", JC, WG, 808, "phản hồi", dash=True)
    m("m14", WG, KH, 852, "hiện câu trả lời", dash=True)
    B.append(cung_diem("m15", (AS, 908 + DY), (KF, 908 + DY), MAU["canhbao"][0],
                       "ai.turn.completed", dash=True))

    B.append('<mxCell id="ghichu" value="%s" style="rounded=1;arcSize=6;html=1;%s'
             'fillColor=#F8FAFC;strokeColor=#CBD5E1;strokeWidth=1.5;align=left;'
             'verticalAlign=middle;spacingLeft=14;fontSize=11.5;fontColor=#475569;" '
             'vertex="1" parent="1">'
             '<mxGeometry x="420" y="%g" width="700" height="58" as="geometry"/></mxCell>'
             % (escape("Chặng cuối chạy nền — khách KHÔNG phải chờ. Sự kiện chỉ chở số đo "
                       "(token, chi phí, độ trễ), không chở nội dung chat: dữ liệu cá nhân "
                       "theo NĐ 13.", {'"': "&quot;"}), FONT, 952 + DY))

    trang("sketch-luot-chat", "\n".join(B), 1424, 1130)


if __name__ == "__main__":
    so_do_cach_ly()
    so_do_router()
    so_do_luot_chat()
