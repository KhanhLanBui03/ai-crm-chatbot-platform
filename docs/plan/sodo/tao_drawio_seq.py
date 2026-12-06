"""Sinh ma XML draw.io cho so do tuan tu 8 use case tieu bieu.

Dung dung bo hinh UML sequence cua draw.io:
  - duong doi (lifeline) shape=umlLifeline, tac nhan dung participant=umlActor
  - thanh kich hoat (execution occurrence) la o con cua duong doi
  - thong diep goi = mui ten lien, thong diep tra ve = mui ten net dut
  - khung ket hop (combined fragment) shape=umlFrame voi toan tu alt / opt / loop,
    moi nhanh alt cach nhau bang duong chia net dut kem dieu kien trong dau moc vuong

Noi dung cac buoc lay tu docs/Dac-ta-UseCase-8-UC-tieu-bieu.docx.
"""
import pathlib

DICH = pathlib.Path(r"E:\KLTN\ai-crm-chatbot-platform\docs\plan\sodo\drawio")

TOP = 140           # dinh vong tron dau duong doi
HEAD = 118          # chieu cao vung vong tron + nhan ten ben duoi
TRON = 56           # duong kinh vong tron doi tuong
SP = 330            # khoang cach giua hai truc duong doi
LE = 200            # le trai cho den truc dau tien
PITCH = 66          # buoc doc moi thong diep
PITCH_SELF = 96     # thong diep tu goi chiem nhieu cho hon
FR_TOP = 54         # chieu cao vung tieu de khung
FR_BOT = 24
FR_DIV = 46         # cho duong chia giua hai nhanh alt
BAR_W = 14

S_ACTOR = ("shape=umlActor;outlineConnect=0;html=1;strokeColor=#000000;strokeWidth=2;"
           "fillColor=none;verticalLabelPosition=bottom;verticalAlign=top;labelPosition=center;align=center;fontSize=19;fontColor=#000000;")
S_BIEN = ("shape=umlBoundary;whiteSpace=wrap;html=1;outlineConnect=0;"
          "fillColor=#64b5e8;strokeColor=#1f6fb2;strokeWidth=2;verticalLabelPosition=bottom;verticalAlign=top;labelPosition=center;align=center;fontSize=19;fontColor=#000000;")
S_DKHIEN = ("ellipse;shape=umlControl;whiteSpace=wrap;html=1;outlineConnect=0;"
            "fillColor=#64b5e8;strokeColor=#1f6fb2;strokeWidth=2;verticalLabelPosition=bottom;verticalAlign=top;labelPosition=center;align=center;fontSize=19;fontColor=#000000;")
S_THUCTHE = ("ellipse;shape=umlEntity;whiteSpace=wrap;html=1;outlineConnect=0;"
             "fillColor=#64b5e8;strokeColor=#1f6fb2;strokeWidth=2;verticalLabelPosition=bottom;verticalAlign=top;labelPosition=center;align=center;fontSize=19;fontColor=#000000;")
S_DOI = "endArrow=none;dashed=1;dashPattern=8 6;html=1;strokeWidth=1;strokeColor=#000000;"
S_BAR = "rounded=0;whiteSpace=wrap;html=1;fillColor=#9ec5e8;strokeColor=#1f6fb2;strokeWidth=1;"

# kieu -> (style, be ngang, chieu cao, do lech truc ngang de tam vong tron nam dung truc)
HINH = {"a": (S_ACTOR, 34, 56, 17),
        "b": (S_BIEN, 70, 56, 42),
        "c": (S_DKHIEN, 56, 62, 28),
        "e": (S_THUCTHE, 56, 62, 28)}
S_MSG = ("html=1;verticalAlign=bottom;endArrow=block;endFill=1;rounded=0;strokeWidth=2;"
         "fontSize=19;labelBackgroundColor=#ffffff;strokeColor=#1f3b63;")
S_RET = ("html=1;verticalAlign=bottom;endArrow=open;endFill=0;endSize=10;dashed=1;rounded=0;"
         "strokeWidth=2;fontSize=20;labelBackgroundColor=#ffffff;")
S_SELF = ("edgeStyle=orthogonalEdgeStyle;html=1;align=left;verticalAlign=middle;spacingLeft=8;"
          "endArrow=block;endFill=1;rounded=0;strokeWidth=2;fontSize=19;"
          "labelBackgroundColor=#ffffff;strokeColor=#1f3b63;")
S_FRAME = ("shape=umlFrame;whiteSpace=wrap;html=1;fillColor=none;strokeColor=#6c8ebf;"
           "strokeWidth=2;width=130;height=44;fontSize=24;fontStyle=1;verticalAlign=middle;"
           "align=center;")
S_COND = "text;html=1;align=left;verticalAlign=top;fontSize=22;fontStyle=2;"
S_DIV = "endArrow=none;dashed=1;html=1;strokeWidth=2;"

STEREO = {"b": "boundary", "c": "control", "e": "entity"}


def esc(s):
    return (s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
             .replace('"', "&quot;"))


class So:
    def __init__(self, tep, ten, nguoi):
        self.tep, self.ten = tep, ten
        self.p = {}        # id -> (thu tu, kieu, nhan)
        self.cx = {}
        for i, (pid, kieu, nhan) in enumerate(nguoi):
            self.p[pid] = (i, kieu, nhan)
            self.cx[pid] = LE + i * SP
        self.y = TOP + HEAD + 56
        self.sk = []       # (loai, ...) da co toa do
        self.khung = []
        self.cham = {k: [] for k in self.p}

    # ─── dat toa do ──────────────────────────────────────────────────────────
    def dat(self, ev, sau=0):
        for e in ev:
            t = e[0]
            if t in ("m", "r"):
                _, a, b, chu = e
                self.sk.append((t, a, b, chu, self.y))
                self.cham[a].append(self.y)
                self.cham[b].append(self.y)
                self.y += PITCH
            elif t == "s":
                _, a, chu = e
                self.sk.append(("s", a, a, chu, self.y))
                self.cham[a].append(self.y)
                self.cham[a].append(self.y + 40)
                self.y += PITCH_SELF
            else:
                self.khung_dat(e, sau)

    def khung_dat(self, e, sau):
        t = e[0]
        if t == "alt":
            nhanh = e[1]
        else:
            nhanh = [(e[1], e[2])]
        tren = self.y
        self.y += FR_TOP
        chia = []
        for k, (dk, con) in enumerate(nhanh):
            if k:
                chia.append((self.y, dk))
                self.y += FR_DIV
            self.dat(con, sau + 1)
        self.y += FR_BOT
        duoi = self.y
        self.y += 22
        lien = self.nguoi_trong(nhanh)
        self.khung.append((t, nhanh[0][0], tren, duoi, lien, chia, sau))

    def nguoi_trong(self, nhanh):
        ra = set()

        def di(ev):
            for e in ev:
                if e[0] in ("m", "r"):
                    ra.add(e[1]); ra.add(e[2])
                elif e[0] == "s":
                    ra.add(e[1])
                elif e[0] == "alt":
                    for _, c in e[1]:
                        di(c)
                else:
                    di(e[2])
        for _, c in nhanh:
            di(c)
        return ra

    # ─── xuat XML ────────────────────────────────────────────────────────────
    def xuat(self):
        day = self.y + 40
        hinh, canh = [], []
        n = [0]

        def eid():
            n[0] += 1
            return f"c{n[0]}"

        bar = {}
        for pid, (i, kieu, nhan) in self.p.items():
            cx = self.cx[pid]
            st, w, h, lech = HINH[kieu]
            hinh.append(f'        <mxCell id="{pid}" value="{esc(nhan)}" style="{st}"\n'
                        f' vertex="1" parent="1">\n          <mxGeometry x="{cx - lech}"\n'
                        f' y="{TOP + 62 - h}" width="{w}" height="{h}" as="geometry"/>\n'
                        f'        </mxCell>\n')
            canh.append(f'        <mxCell id="{pid}_l" style="{S_DOI}" edge="1" parent="1">\n'
                        f'          <mxGeometry relative="1" as="geometry">\n'
                        f'            <mxPoint x="{cx}" y="{TOP + HEAD}" as="sourcePoint"/>\n'
                        f'            <mxPoint x="{cx}" y="{day}" as="targetPoint"/>\n'
                        f'          </mxGeometry>\n        </mxCell>\n')
            if self.cham[pid]:
                t0, t1 = min(self.cham[pid]) - 14, max(self.cham[pid]) + 14
                bar[pid] = (t0, t1 - t0)

        # khung ket hop ve truoc de nam duoi cac mui ten
        kh = []
        for t, dk, tren, duoi, lien, chia, sau in self.khung:
            cs = [self.cx[p] for p in lien] or [LE]
            pad = max(80, 190 - sau * 44)
            x0, x1 = min(cs) - pad, max(cs) + pad
            fid = f"f{len(kh)}"
            kh.append(f'        <mxCell id="{fid}" value="{esc(t)}" style="{S_FRAME}" vertex="1" '
                      f'parent="1">\n          <mxGeometry x="{x0}" y="{tren}" '
                      f'width="{x1 - x0}" height="{duoi - tren}" as="geometry"/>\n'
                      f'        </mxCell>\n')
            kh.append(f'        <mxCell id="{fid}d" value="{esc("[" + dk + "]")}" '
                      f'style="{S_COND}" vertex="1" parent="1">\n'
                      f'          <mxGeometry x="{x0 + 146}" y="{tren + 6}" '
                      f'width="{x1 - x0 - 160}" height="36" as="geometry"/>\n'
                      f'        </mxCell>\n')
            for j, (yc, dk2) in enumerate(chia):
                canh.append(f'        <mxCell id="{fid}v{j}" style="{S_DIV}" edge="1" parent="1">\n'
                            f'          <mxGeometry relative="1" as="geometry">\n'
                            f'            <mxPoint x="{x0}" y="{yc}" as="sourcePoint"/>\n'
                            f'            <mxPoint x="{x1}" y="{yc}" as="targetPoint"/>\n'
                            f'          </mxGeometry>\n        </mxCell>\n')
                kh.append(f'        <mxCell id="{fid}c{j}" value="{esc("[" + dk2 + "]")}" '
                          f'style="{S_COND}" vertex="1" parent="1">\n'
                          f'          <mxGeometry x="{x0 + 14}" y="{yc + 4}" '
                          f'width="{x1 - x0 - 28}" height="36" as="geometry"/>\n'
                          f'        </mxCell>\n')

        for pid, (t0, h) in bar.items():
            hinh.append(f'        <mxCell id="{pid}_b" value="" style="{S_BAR}" vertex="1"\n'
                        f' parent="1">\n          <mxGeometry x="{self.cx[pid] - BAR_W // 2}"\n'
                        f' y="{t0}" width="{BAR_W}" height="{h}" as="geometry"/>\n'
                        f'        </mxCell>\n')

        def frac(pid, y):
            t0, h = bar[pid]
            return round((y - t0) / h, 4)

        for t, a, b, chu, y in self.sk:
            if t == "s":
                st = (f"{S_SELF}exitX=1;exitY={frac(a, y)};exitDx=0;exitDy=0;"
                      f"entryX=1;entryY={frac(a, y + 40)};entryDx=0;entryDy=0;")
                canh.append(f'        <mxCell id="{eid()}" value="{esc(chu)}" style="{st}" '
                            f'edge="1" parent="1" source="{a}_b" target="{a}_b">\n'
                            f'          <mxGeometry relative="1" as="geometry">\n'
                            f'            <Array as="points">\n'
                            f'              <mxPoint x="{self.cx[a] + 130}" y="{y}"/>\n'
                            f'              <mxPoint x="{self.cx[a] + 130}" y="{y + 40}"/>\n'
                            f'            </Array>\n          </mxGeometry>\n'
                            f'        </mxCell>\n')
                continue
            phai = self.p[a][0] < self.p[b][0]
            st = ((S_MSG if t == "m" else S_RET)
                  + f"exitX={1 if phai else 0};exitY={frac(a, y)};exitDx=0;exitDy=0;"
                  + f"entryX={0 if phai else 1};entryY={frac(b, y)};entryDx=0;entryDy=0;")
            canh.append(f'        <mxCell id="{eid()}" value="{esc(chu)}" style="{st}" edge="1" '
                        f'parent="1" source="{a}_b" target="{b}_b">\n'
                        f'          <mxGeometry relative="1" as="geometry"/>\n'
                        f'        </mxCell>\n')

        xml = ('<mxfile host="app.diagrams.net">\n'
               f'  <diagram name="{esc(self.ten)}" id="{self.tep}">\n'
               '    <mxGraphModel dx="1422" dy="800" grid="1" gridSize="10" guides="1" '
               'tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" '
               'pageWidth="1169" pageHeight="827" math="0" shadow="0">\n'
               '      <root>\n        <mxCell id="0"/>\n        <mxCell id="1" parent="0"/>\n'
               + "".join(kh) + "".join(hinh) + "".join(canh) +
               '      </root>\n    </mxGraphModel>\n  </diagram>\n</mxfile>\n')
        DICH.mkdir(parents=True, exist_ok=True)
        (DICH / self.tep).write_text(xml, encoding="utf-8")
        print(f"{self.tep:34s} {len(self.p)} doi tuong  {len(self.sk):2d} thong diep  "
              f"{len(self.khung)} khung  {len(xml) / 1024:5.1f} KB")


def ve(tep, ten, nguoi, ev):
    s = So(tep, ten, nguoi)
    s.dat(ev)
    s.xuat()


# ═══ UC003 ═══════════════════════════════════════════════════════════════════
ve("seq-uc003-quan-ly-nguoi-dung.drawio", "UC003 Quan ly nguoi dung va phan quyen", [
    ("QTV", "a", "Quản trị viên"),
    ("GD", "b", "GD_QuanLyNguoiDung<br>web-dashboard"),
    ("CTRL", "c", "Ctrl_NguoiDung<br>java-core"),
    ("HM", "c", "DV_HanMuc"),
    ("NGD", "e", "ThucThe_NguoiDung"),
    ("MAIL", "b", "DV_GuiThu"),
    ("LOG", "e", "ThucThe_NhatKyKiemToan"),
], [
    ("m", "QTV", "GD", '1. Chọn "Mời thành viên"'),
    ("r", "GD", "QTV", "2. Hiển thị biểu mẫu mời thành viên"),
    ("m", "QTV", "GD", '3. Nhập thư điện tử, chọn vai trò, nhấn "Gửi lời mời"'),
    ("m", "GD", "CTRL", "4. MoiThanhVien(email, vaiTro)"),
    ("m", "CTRL", "HM", "5. KiemHanMucNguoiDung(tenantId)"),
    ("r", "HM", "CTRL", "6. soNguoiDungHienTai, hanMucGoi"),
    ("alt", [
        ("đã đạt hạn mức người dùng của gói", [
            ("r", "CTRL", "GD", "7. HTTP 409 kèm hạn mức hiện tại"),
            ("r", "GD", "QTV", "8. Thông báo hạn mức, đề xuất nâng cấp gói"),
        ]),
        ("còn hạn mức, nhưng thư điện tử đã tồn tại", [
            ("m", "CTRL", "NGD", "9. TimTheoThuDienTu(tenantId, email)"),
            ("r", "NGD", "CTRL", "10. Bản ghi người dùng đã tồn tại"),
            ("r", "CTRL", "GD", "11. HTTP 409, đề xuất chỉnh sửa vai trò tài khoản hiện có"),
        ]),
        ("còn hạn mức và thư điện tử chưa dùng", [
            ("m", "CTRL", "NGD", "12. TaoNguoiDung(email, vaiTro, chờ xác nhận, tenantId)"),
            ("m", "CTRL", "MAIL", "13. GuiThuMoi(email, lienKetDatMatKhau có thời hạn)"),
            ("r", "MAIL", "CTRL", "14. Kết quả gửi thư"),
            ("opt", "dịch vụ gửi thư điện tử gặp lỗi", [
                ("m", "CTRL", "LOG", "15. Ghi lỗi gửi thư, giữ tài khoản ở trạng thái chờ"),
                ("m", "QTV", "GD", '16. Chọn "Gửi lại lời mời"'),
                ("m", "CTRL", "MAIL", "17. Sinh liên kết mới, liên kết cũ hết hiệu lực"),
            ]),
            ("m", "CTRL", "LOG", "18. GhiNhatKyKiemToan(mời thành viên, vai trò, người thực hiện)"),
            ("r", "CTRL", "GD", "19. HTTP 201 kèm thông tin người dùng"),
            ("r", "GD", "QTV", "20. Cập nhật danh sách người dùng trên giao diện"),
        ]),
    ]),
])

# ═══ UC009 ═══════════════════════════════════════════════════════════════════
ve("seq-uc009-nhung-web-widget.drawio", "UC009 Nhung Web Widget vao website", [
    ("QTV", "a", "Quản trị viên"),
    ("GD", "b", "GD_CauHinhWidget<br>web-dashboard"),
    ("CTRL", "c", "Ctrl_Widget<br>java-core"),
    ("CFG", "e", "ThucThe_CauHinhWidget"),
    ("WID", "b", "GD_KhungChat<br>web-widget"),
    ("KH", "a", "Khách truy cập"),
], [
    ("m", "QTV", "GD", "1. Mở màn hình quản lý Web Widget"),
    ("m", "GD", "CTRL", "2. LayCauHinhWidget(tenantId)"),
    ("r", "CTRL", "GD", "3. Màu chủ đạo, vị trí, lời chào, ảnh đại diện"),
    ("m", "QTV", "GD", "4. Tùy chỉnh giao diện"),
    ("s", "GD", "5. Dựng lại khung xem trước theo thời gian thực"),
    ("m", "QTV", "GD", "6. Nhập danh sách tên miền được phép, nhấn Sinh mã nhúng"),
    ("m", "GD", "CTRL", "7. SinhMaNhung(tenantId, danhSachTenMien)"),
    ("m", "CTRL", "CFG", "8. Lưu khóa công khai và danh sách tên miền được phép"),
    ("r", "CTRL", "GD", "9. Đoạn mã thẻ script kèm khóa công khai"),
    ("r", "GD", "QTV", "10. Hiển thị đoạn mã kèm nút sao chép nhanh"),
    ("m", "KH", "WID", "11. Mở trang web đã nhúng khung chat"),
    ("m", "WID", "CTRL", "12. KhoiTaoPhien(widgetKey, tenMienGoc)"),
    ("m", "CTRL", "CFG", "13. Đọc cấu hình và danh sách tên miền được phép"),
    ("r", "CFG", "CTRL", "14. Cấu hình widget, trạng thái thuê bao"),
    ("alt", [
        ("tên miền gốc không nằm trong danh sách được phép", [
            ("r", "CTRL", "WID", "15. HTTP 403, ghi nhật ký nỗ lực truy cập kèm tên miền"),
            ("r", "WID", "KH", "16. Không hiển thị khung chat"),
        ]),
        ("thuê bao hết hạn hoặc doanh nghiệp bị tạm ngưng", [
            ("r", "CTRL", "WID", "17. HTTP 402 kèm mã dịch vụ tạm ngừng"),
            ("r", "WID", "KH", "18. Thông báo dịch vụ tạm ngừng, không nhận tin nhắn mới"),
        ]),
        ("tên miền hợp lệ và thuê bao còn hiệu lực", [
            ("opt", "đã có phiên trước đó trên cùng trình duyệt", [
                ("r", "CTRL", "WID", "19. Khôi phục phiên cũ kèm lịch sử hội thoại gần nhất"),
            ]),
            ("r", "CTRL", "WID", "20. HTTP 200 kèm phiên khách ẩn danh và cấu hình giao diện"),
            ("r", "WID", "KH", "21. Hiển thị khung chat theo cấu hình"),
        ]),
    ]),
])

# ═══ UC012 ═══════════════════════════════════════════════════════════════════
ve("seq-uc012-hop-thu-hop-nhat.drawio", "UC012 Xem hop thu hop nhat", [
    ("NV", "a", "Nhân viên"),
    ("GD", "b", "GD_HopThu<br>web-dashboard"),
    ("WS", "b", "Kenh_ThoiGianThuc<br>WebSocket"),
    ("CTRL", "c", "Ctrl_HopThu<br>java-core"),
    ("HT", "e", "ThucThe_HoiThoai"),
    ("TN", "e", "ThucThe_TinNhan"),
], [
    ("m", "NV", "GD", "1. Mở màn hình hộp thư hợp nhất"),
    ("m", "GD", "CTRL", "2. LayDanhSachHoiThoai(tenantId, conTro)"),
    ("m", "CTRL", "HT", "3. Truy vấn hội thoại, sắp theo thời điểm tin nhắn cuối"),
    ("r", "HT", "CTRL", "4. Trang hội thoại kèm con trỏ kế tiếp"),
    ("alt", [
        ("doanh nghiệp chưa phát sinh hội thoại nào", [
            ("r", "CTRL", "GD", "5. Danh sách rỗng"),
            ("r", "GD", "NV", "6. Trạng thái chưa có dữ liệu kèm hướng dẫn nhúng khung chat"),
        ]),
        ("đã có hội thoại", [
            ("r", "CTRL", "GD", "7. Danh sách kèm kênh, trích tin cuối, trạng thái, người phụ "
                                "trách"),
            ("m", "GD", "WS", "8. MoKetNoi(tenantId)"),
            ("loop", "trong khi màn hình hộp thư còn mở", [
                ("m", "WS", "GD", "9. Sự kiện tin nhắn mới"),
                ("s", "GD", "10. Chèn hội thoại lên đầu danh sách"),
                ("opt", "kết nối thời gian thực bị gián đoạn", [
                    ("m", "GD", "WS", "11. Tự kết nối lại và đồng bộ tin nhắn phát sinh khi mất "
                                      "kết nối"),
                ]),
            ]),
            ("m", "NV", "GD", "12. Lọc theo trạng thái, kênh, người phụ trách hoặc thẻ"),
            ("m", "GD", "CTRL", "13. LayDanhSachHoiThoai(bộ lọc, conTro)"),
            ("r", "CTRL", "GD", "14. Danh sách đã lọc, phân trang bằng con trỏ"),
            ("m", "NV", "GD", "15. Chọn một hội thoại để xem chi tiết"),
            ("m", "GD", "CTRL", "16. LayChiTietHoiThoai(hoiThoaiId)"),
            ("m", "CTRL", "TN", "17. Lấy các tin nhắn gần nhất theo con trỏ"),
            ("r", "TN", "CTRL", "18. Tin nhắn kèm con trỏ để cuộn lên tải thêm"),
            ("opt", "hội thoại đang được nhân viên khác xem", [
                ("r", "CTRL", "GD", "19. Chỉ báo đang có người khác xử lý hội thoại này"),
            ]),
            ("m", "CTRL", "HT", "20. DanhDauDaDoc(hoiThoaiId)"),
            ("r", "CTRL", "GD", "21. Tin nhắn, tóm tắt do tác tử AI sinh, thông tin khách hàng"),
            ("r", "GD", "NV", "22. Hiển thị hội thoại, phân biệt tin của khách, AI và nhân viên"),
        ]),
    ]),
])

# ═══ UC026 ═══════════════════════════════════════════════════════════════════
ve("seq-uc026-tom-tat-hoi-thoai.drawio", "UC026 Tom tat noi dung hoi thoai", [
    ("NV", "a", "Nhân viên"),
    ("KQ", "b", "HangDoiSuKien<br>Kafka"),
    ("DV", "c", "DV_TomTat<br>ai-service"),
    ("HT", "e", "ThucThe_HoiThoai"),
    ("LLM", "b", "MoHinhNgonNgu<br>Gemini"),
    ("TT", "e", "ThucThe_TomTat"),
    ("SO", "e", "SoTuongTac<br>ai_interactions"),
], [
    ("alt", [
        ("kích hoạt tự động", [
            ("m", "KQ", "DV", "1. Sự kiện: chuyển giao nhân viên, kết thúc hội thoại, hoặc đạt "
                              "ngưỡng số lượt"),
        ]),
        ("nhân viên yêu cầu tóm tắt lại thủ công", [
            ("m", "NV", "DV", "2. YeuCauTomTatLai(hoiThoaiId)"),
        ]),
    ]),
    ("m", "DV", "HT", "3. NapCacLuot(hoiThoaiId, phamVi)"),
    ("r", "HT", "DV", "4. Danh sách lượt hội thoại"),
    ("alt", [
        ("hội thoại vượt cửa sổ ngữ cảnh của mô hình", [
            ("loop", "cho từng phần của hội thoại", [
                ("m", "DV", "LLM", "5. SinhTomTatPhan(cacLuotTrongPhan)"),
                ("r", "LLM", "DV", "6. Tóm tắt của phần"),
            ]),
            ("m", "DV", "LLM", "7. TongHopCacPhan(cacTomTatPhan)"),
        ]),
        ("hội thoại vừa cửa sổ ngữ cảnh", [
            ("m", "DV", "LLM", "8. SinhTomTat(nhu cầu chính, thông tin đã cung cấp, vấn đề chưa "
                               "giải quyết, bước tiếp theo)"),
        ]),
    ]),
    ("r", "LLM", "DV", "9. Bản tóm tắt có cấu trúc"),
    ("alt", [
        ("mô hình ngôn ngữ trả về lỗi", [
            ("m", "DV", "SO", "10. Ghi lỗi, giữ nguyên bản tóm tắt trước đó"),
            ("r", "DV", "NV", "11. Chỉ báo bản tóm tắt chưa được cập nhật"),
        ]),
        ("sinh tóm tắt thành công", [
            ("s", "DV", "12. Loại bỏ dữ liệu định danh không cần cho nghiệp vụ"),
            ("m", "DV", "TT", "13. LuuTomTat(hoiThoaiId, thoiDiem, phienBanMoHinh)"),
            ("m", "DV", "SO", "14. GhiLuot(token, chi phí, độ trễ)"),
            ("r", "DV", "NV", "15. Hiển thị tóm tắt ở đầu khung hội thoại"),
        ]),
    ]),
])

# ═══ UC029 ═══════════════════════════════════════════════════════════════════
ve("seq-uc029-trich-xuat-tin-hieu.drawio", "UC029 Trich xuat tin hieu quan tam", [
    ("KQ", "b", "HangDoiSuKien<br>Kafka"),
    ("DV", "c", "DV_TrichXuat<br>ai-service"),
    ("HT", "e", "ThucThe_HoiThoai"),
    ("LLM", "b", "MoHinhNgonNgu<br>Gemini"),
    ("TH", "e", "ThucThe_TinHieu"),
    ("SO", "e", "SoTuongTac"),
], [
    ("m", "KQ", "DV", "1. Sự kiện kết thúc lượt hội thoại, xử lý bất đồng bộ"),
    ("m", "DV", "HT", "2. NapHoiThoai và bộ tín hiệu đã trích xuất ở lượt trước"),
    ("r", "HT", "DV", "3. Nội dung hội thoại, bộ tín hiệu cũ"),
    ("alt", [
        ("chỉ có nội dung xã giao, không có tín hiệu thương mại", [
            ("m", "DV", "TH", "4. Ghi bộ tín hiệu rỗng, không gọi mô hình, không kích hoạt chấm "
                              "điểm"),
        ]),
        ("có tín hiệu thương mại", [
            ("loop", "tối đa 2 lần, lần sau siết chặt lời nhắc", [
                ("m", "DV", "LLM", "5. TrichXuatTheoLuocDo(hoiThoai, luocDoRangBuoc)"),
                ("r", "LLM", "DV", "6. Sản phẩm quan tâm, ngân sách, mức khẩn cấp, liên hệ, phản "
                                   "đối"),
                ("s", "DV", "7. Kiểm tra đầu ra hợp lệ theo lược đồ"),
            ]),
            ("alt", [
                ("vẫn không đúng lược đồ sau 2 lần", [
                    ("m", "DV", "SO", "8. Ghi nhật ký lỗi, giữ nguyên bộ tín hiệu cũ"),
                ]),
                ("đầu ra hợp lệ", [
                    ("s", "DV", "9. Hợp nhất với tín hiệu cũ, giữ cả hai giá trị mâu thuẫn kèm "
                                "dấu thời gian"),
                    ("m", "DV", "TH", "10. LuuBoTinHieu(hoiThoaiId, khachHangId, thoiDiem)"),
                    ("m", "DV", "KQ", "11. Phát sự kiện tín hiệu đã cập nhật"),
                ]),
            ]),
        ]),
    ]),
])

# ═══ UC030 ═══════════════════════════════════════════════════════════════════
ve("seq-uc030-cham-diem-lead.drawio", "UC030 Cham diem khach hang tiem nang", [
    ("KQ", "b", "HangDoiSuKien<br>Kafka"),
    ("DV", "c", "DV_ChamDiem<br>ai-service"),
    ("TH", "e", "ThucThe_TinHieu"),
    ("MH", "b", "BoSuyLuan<br>inference ONNX"),
    ("DIEM", "e", "sales.lead_scores"),
    ("CFG", "e", "ThucThe_CauHinhNguong"),
], [
    ("m", "KQ", "DV", "1. Sự kiện tín hiệu đã cập nhật"),
    ("m", "DV", "TH", "2. Lấy tín hiệu và đặc trưng hành vi: số lượt, thời lượng, kênh"),
    ("r", "TH", "DV", "3. Đặc trưng thô"),
    ("s", "DV", "4. Dựng và chuẩn hóa vector đặc trưng theo tham số của phiên bản mô hình"),
    ("alt", [
        ("mô hình học máy đã huấn luyện và đang hoạt động", [
            ("m", "DV", "MH", "5. ChamDiem(vectorDacTrung)"),
            ("r", "MH", "DV", "6. Điểm tiềm năng và trọng số đóng góp"),
            ("s", "DV", "7. Xác định ba yếu tố đóng góp nhiều nhất"),
        ]),
        ("mô hình chưa huấn luyện hoặc đang gặp lỗi", [
            ("s", "DV", "8. Dùng bảng điểm theo luật, đánh dấu phiên bản là bản luật"),
        ]),
    ]),
    ("m", "DV", "DIEM", "9. LuuBanGhiDiem(giá trị, phiên bản, vector, ba yếu tố, thời điểm)"),
    ("m", "DV", "CFG", "10. LayNguongCuaDoanhNghiep(tenantId)"),
    ("r", "CFG", "DV", "11. Ngưỡng tạo Lead tự động"),
    ("alt", [
        ("điểm vượt ngưỡng của doanh nghiệp", [
            ("m", "DV", "KQ", "12. Phát sự kiện điểm đã cập nhật để tạo Lead tự động"),
        ]),
        ("điểm không vượt ngưỡng", [
            ("s", "DV", "13. Chỉ giữ bản ghi điểm, không tạo Lead"),
        ]),
    ]),
])

# ═══ UC034 ═══════════════════════════════════════════════════════════════════
ve("seq-uc034-quan-ly-deal-pheu.drawio", "UC034 Quan ly Deal theo pheu ban hang", [
    ("ND", "a", "Người dùng"),
    ("GD", "b", "GD_BangPheu<br>web-dashboard"),
    ("CTRL", "c", "Ctrl_Deal<br>java-core"),
    ("GDOAN", "e", "ThucThe_GiaiDoan"),
    ("DEAL", "e", "ThucThe_Deal"),
    ("KQ", "b", "HangDoiSuKien<br>Kafka"),
], [
    ("m", "ND", "GD", "1. Mở bảng phễu bán hàng"),
    ("m", "GD", "CTRL", "2. LayBangPheu(tenantId)"),
    ("m", "CTRL", "GDOAN", "3. Lấy danh sách giai đoạn theo cấu hình doanh nghiệp"),
    ("m", "CTRL", "DEAL", "4. Lấy cơ hội kèm giá trị và ngày dự kiến chốt"),
    ("r", "CTRL", "GD", "5. Cột giai đoạn, thẻ cơ hội, tổng giá trị và số lượng mỗi cột"),
    ("m", "ND", "GD", "6. Kéo thả một thẻ sang giai đoạn khác"),
    ("opt", "giai đoạn đích là thắng hoặc thua", [
        ("r", "GD", "ND", "7. Yêu cầu nhập lý do; lý do thua lưu làm dữ liệu phân tích"),
    ]),
    ("m", "GD", "CTRL", "8. ChuyenGiaiDoan(dealId, giaiDoanDich, lyDo)"),
    ("s", "CTRL", "9. Kiểm tra chuyển giai đoạn hợp lệ và điều kiện bắt buộc của giai đoạn đích"),
    ("alt", [
        ("thiếu thông tin bắt buộc của giai đoạn đích", [
            ("loop", "đến khi đủ dữ liệu", [
                ("r", "CTRL", "GD", "10. HTTP 422 kèm danh sách trường còn thiếu"),
                ("m", "ND", "GD", "11. Bổ sung thông tin, ví dụ giá trị dự kiến"),
                ("m", "GD", "CTRL", "12. ChuyenGiaiDoan(dealId, giaiDoanDich, dữ liệu bổ sung)"),
            ]),
        ]),
        ("đủ điều kiện chuyển giai đoạn", [
            ("m", "CTRL", "DEAL", "13. Cập nhật giai đoạn và ghi nhận thời điểm chuyển"),
            ("m", "CTRL", "KQ", "14. Phát sự kiện deal đã chuyển giai đoạn để cập nhật số liệu "
                                "phễu"),
            ("r", "CTRL", "GD", "15. HTTP 200 kèm thẻ đã cập nhật"),
            ("opt", "quá ngày dự kiến chốt mà chưa chuyển giai đoạn", [
                ("r", "GD", "ND", "16. Đánh dấu nổi bật trên bảng phễu và nhắc người phụ trách"),
            ]),
            ("m", "ND", "GD", "17. Chọn một cơ hội để xem chi tiết"),
            ("m", "GD", "CTRL", "18. LayChiTietDeal(dealId)"),
            ("r", "CTRL", "GD", "19. Cơ hội, hoạt động chăm sóc, Lead nguồn, liên kết hội thoại "
                                "gốc"),
        ]),
    ]),
])

# ═══ UC039 ═══════════════════════════════════════════════════════════════════
ve("seq-uc039-bao-cao-hieu-qua-ai.drawio", "UC039 Xem bao cao hieu qua va chi phi AI", [
    ("QTV", "a", "Quản trị viên"),
    ("GD", "b", "GD_BaoCaoAI<br>web-dashboard"),
    ("CTRL", "c", "Ctrl_PhanTich<br>java-core"),
    ("MET", "e", "analytics.metrics_daily"),
    ("SO", "e", "ai_interactions"),
    ("KT", "e", "ThucThe_KhoangTrongTriThuc"),
], [
    ("m", "QTV", "GD", "1. Mở báo cáo hiệu quả tác tử AI"),
    ("m", "GD", "CTRL", "2. LayBaoCaoHieuQua(tenantId, khoangThoiGian)"),
    ("m", "CTRL", "MET", "3. Lấy số liệu tổng hợp theo ngày"),
    ("m", "CTRL", "SO", "4. Lấy phân bố lượt theo nhánh, token, chi phí, độ trễ theo chặng"),
    ("r", "SO", "CTRL", "5. Số liệu chi tiết kèm phiên bản mô hình"),
    ("opt", "doanh nghiệp đổi mô hình ngôn ngữ giữa kỳ báo cáo", [
        ("s", "CTRL", "6. Tách số liệu theo từng phiên bản mô hình để so sánh công bằng"),
    ]),
    ("r", "CTRL", "GD", "7. Tỉ lệ xử lý trọn vẹn, từ chối, chuyển giao, phản hồi tích cực, chi "
                        "phí, độ trễ"),
    ("opt", "chi phí một ngày tăng bất thường so với mức trung bình", [
        ("r", "GD", "QTV", "8. Cảnh báo kèm ngày phát sinh và nhánh chiếm tỉ trọng lớn nhất"),
    ]),
    ("opt", "độ trễ một chặng vượt ngưỡng cấu hình", [
        ("r", "GD", "QTV", "9. Chỉ rõ chặng gây chậm"),
    ]),
    ("loop", "mỗi lần quản trị viên đổi điều kiện lọc", [
        ("m", "QTV", "GD", "10. Lọc theo khoảng thời gian, kênh hoặc phiên bản mô hình"),
        ("m", "GD", "CTRL", "11. LayBaoCaoHieuQua(bộ lọc mới)"),
        ("alt", [
            ("khoảng thời gian lọc không có lượt xử lý nào", [
                ("r", "GD", "QTV", "12. Trạng thái chưa có dữ liệu thay vì các ô số bằng không"),
            ]),
            ("có dữ liệu trong khoảng lọc", [
                ("r", "GD", "QTV", "13. Cập nhật toàn bộ báo cáo theo điều kiện lọc"),
            ]),
        ]),
    ]),
    ("m", "QTV", "GD", "14. Xem danh sách khoảng trống tri thức"),
    ("m", "GD", "CTRL", "15. LayKhoangTrongTriThuc(tenantId)"),
    ("m", "CTRL", "KT", "16. Lấy các lượt từ chối đã tích lũy, nhóm theo chủ đề"),
    ("r", "KT", "CTRL", "17. Danh sách sắp xếp theo tần suất"),
    ("r", "GD", "QTV", "18. Hiển thị danh sách kèm liên kết bổ sung tài liệu tương ứng"),
])
