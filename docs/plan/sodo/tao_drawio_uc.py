"""Sinh ma XML draw.io cho so do hoat dong 8 use case tieu bieu.

Kieu ve theo dung tep mau nguoi dung gui (so do tai len tai lieu UC018):

  - hai lan boi doc, TIEU DE DUNG DUNG o canh trai (horizontal=0, startSize=80)
  - lan "nguoi dung" nen lam #dae8fc, lan "he thong" nen tim #e1d5e7
  - hop hoat dong bo goc, chu co 50, mui ten net day 6
  - hinh thoi CO CAU HOI ben trong, nhan "Co" / "Khong" dat tren mui ten
  - hop ngoai le to do #f8cecc, hop thay the to vang #fff2cc, buoc ket thuc to xanh #d5e8d4
  - bat dau: cham tron den; ket thuc: vong tron trang long cham den (nhom hai hinh ellipse)

Khac ban mau mot diem, va la co y: moi hop TU TINH CHIEU CAO theo do dai cau chu, nen
khong hop nao bi tran chu ra ngoai khung.

Noi dung cac buoc lay tu docs/Dac-ta-UseCase-8-UC-tieu-bieu.docx.
"""
import math
import pathlib

DICH = pathlib.Path(r"E:\KLTN\ai-crm-chatbot-platform\docs\plan\sodo\drawio")

# ─── Hinh hoc ────────────────────────────────────────────────────────────────
TIEU_DE = 80                 # be ngang thanh tieu de dung dung cua lan
MAIN_X, MAIN_W = 140, 1000   # cot chinh
SIDE_X, SIDE_W = 1490, 900   # cot nhanh phu (ngoai le / thay the)
TERM_X, TERM_W, TERM_H = 2570, 130, 120
LAN_HEP = MAIN_X + MAIN_W + 140          # lan khong co nhanh phu
LAN_RONG = TERM_X + TERM_W + 60          # lan co nhanh phu
Y0, GAP = 170, 110
H_ACT, H_DEC = 120, 280
D_BAT = 100
FS = 50
FS_CANH = 50

S_LAN_A = ("swimlane;html=1;horizontal=0;startSize={};fillColor=#dae8fc;strokeColor=#6c8ebf;"
           "fontSize={};fontStyle=1;swimlaneFillColor=#ffffff;strokeWidth=1;").format(TIEU_DE, FS)
S_LAN_B = ("swimlane;html=1;horizontal=0;startSize={};fillColor=#e1d5e7;strokeColor=#9673a6;"
           "fontSize={};fontStyle=1;swimlaneFillColor=#ffffff;fontColor=#000000;"
           "strokeWidth=1;").format(TIEU_DE, FS)

S_ACT = f"rounded=1;whiteSpace=wrap;html=1;arcSize=12;fontSize={FS};"
S_OK = (f"rounded=1;whiteSpace=wrap;html=1;arcSize=12;fillColor=#d5e8d4;strokeColor=#82b366;"
        f"fontSize={FS};")
S_ALT = (f"rounded=1;whiteSpace=wrap;html=1;arcSize=12;fillColor=#fff2cc;strokeColor=#d6b656;"
         f"fontSize={FS};")
S_EXC = (f"rounded=1;whiteSpace=wrap;html=1;arcSize=12;fillColor=#f8cecc;strokeColor=#b85450;"
         f"fontSize={FS};")
S_DEC = f"rhombus;whiteSpace=wrap;html=1;fontSize={FS};"
S_BAT = f"ellipse;html=1;fillColor=#000000;strokeColor=#000000;fontSize={FS};"
S_EDGE = (f"edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;fontSize={FS_CANH};strokeWidth=6;")

KIEU = {"act": S_ACT, "ok": S_OK, "alt": S_ALT, "exc": S_EXC, "dec": S_DEC}

DOC = "exitX=0.5;exitY=1;exitDx=0;exitDy=0;entryX=0.5;entryY=0;entryDx=0;entryDy=0;"
SANG_PHAI = "exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=0;entryY=0.5;entryDx=0;entryDy=0;"
SANG_TRAI = "exitX=0;exitY=0.5;exitDx=0;exitDy=0;entryX=1;entryY=0.5;entryDx=0;entryDy=0;"
VONG_PHAI = "exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=1;entryY=0.5;entryDx=0;entryDy=0;"


def esc(s):
    return (s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
             .replace('"', "&quot;"))


def cao_hop(chu, w, fs=FS):
    """Chieu cao vua du chua het chu, uoc theo so ky tu moi dong."""
    moi_dong = max(8, int(w / (fs * 0.52)))
    dong = max(1, math.ceil(len(chu) / moi_dong))
    return max(H_ACT, dong * int(fs * 1.3) + 40)


def cao_thoi(chu, w, fs=FS):
    """Hinh thoi chi dung duoc khoang nua be ngang o giua nen phai cao hon nhieu."""
    moi_dong = max(6, int(w * 0.5 / (fs * 0.52)))
    dong = max(1, math.ceil(len(chu) / moi_dong))
    return max(H_DEC, int(dong * fs * 1.3 * 2.2) + 60)


def o(xid, parent, style, val, x, y, w, h):
    return (f'        <mxCell id="{xid}" value="{esc(val)}" style="{style}" vertex="1" '
            f'parent="{parent}">\n'
            f'          <mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/>\n'
            f'        </mxCell>\n')


def ket_thuc(xid, parent, x, y):
    """Nut ket thuc: vong tron trang vien den, long mot cham den o giua."""
    return (f'        <mxCell id="{xid}" value="" style="group;strokeWidth=22;" vertex="1" '
            f'connectable="0" parent="{parent}">\n'
            f'          <mxGeometry x="{x}" y="{y}" width="{TERM_W}" height="{TERM_H}" '
            f'as="geometry"/>\n        </mxCell>\n'
            f'        <mxCell id="{xid}_o" value="" style="ellipse;html=1;aspect=fixed;'
            f'fillColor=#FFFFFF;strokeColor=#000000;strokeWidth=3;" vertex="1" parent="{xid}">\n'
            f'          <mxGeometry width="120" height="120" as="geometry"/>\n'
            f'        </mxCell>\n'
            f'        <mxCell id="{xid}_i" value="" style="ellipse;html=1;aspect=fixed;'
            f'fillColor=#000000;strokeColor=none;" vertex="1" parent="{xid}">\n'
            f'          <mxGeometry x="19.5" y="19.5" width="81" height="81" as="geometry"/>\n'
            f'        </mxCell>\n')


def e(xid, src, dst, val="", extra=""):
    return (f'        <mxCell id="{xid}" value="{esc(val)}" style="{S_EDGE}{extra}" edge="1" '
            f'parent="1" source="{src}" target="{dst}">\n'
            f'          <mxGeometry relative="1" as="geometry"/>\n'
            f'        </mxCell>\n')


def ve(ten_tep, tieu_de, lan_a, lan_b, chuoi):
    """chuoi: danh sach (id, lan, kieu, chu, [nhanh...]).

    kieu: bat | ket | act | ok | dec.  Voi dec thi `chu` la CAU HOI dat trong hinh thoi.
    nhanh: (nhan_tren_mui_ten, kieu_hop, chu, ket) voi ket la 'end' hoac 'to:<id>'.
    """
    co_nhanh = {"A": False, "B": False}
    for nid, lan, kieu, chu, *rest in chuoi:
        if rest and rest[0]:
            co_nhanh[lan] = True
    rong = {k: (LAN_RONG if v else LAN_HEP) for k, v in co_nhanh.items()}

    dat = {}
    ly = Y0
    day_lan = {"A": Y0, "B": Y0}
    truoc = None

    for nid, lan, kieu, chu, *rest in chuoi:
        if kieu == "bat":
            hn, wn = D_BAT, D_BAT
        elif kieu == "ket":
            hn, wn = TERM_H, TERM_W
        elif kieu == "dec":
            hn, wn = cao_thoi(chu, MAIN_W), MAIN_W
        else:
            hn, wn = cao_hop(chu, MAIN_W), MAIN_W
        nhanh = [b if len(b) == 4 else (b[0], "alt", b[1], b[2]) for b in (rest[0] if rest else [])]
        cn = [cao_hop(b[2], SIDE_W) for b in nhanh]
        tong = sum(cn) + 80 * (len(cn) - 1) if cn else 0
        hk = max(hn, tong)
        if truoc and lan != truoc[0] and day_lan[lan] <= truoc[1]:
            y = truoc[1]
        else:
            y = max(ly, day_lan[lan])
        yc, vt = y + (hk - tong) // 2, []
        for c in cn:
            vt.append((yc, c))
            yc += c + 80
        dat[nid] = (lan, y, hk, y + (hk - hn) // 2, hn, wn, vt)
        day_lan[lan] = y + hk + GAP
        truoc = (lan, y, hk)
        ly = max(ly, y + hk + GAP)

    cao = ly + 120
    body = [o("LA", "1", S_LAN_A, lan_a, 0, 0, rong["A"], cao),
            o("LB", "1", S_LAN_B, lan_b, rong["A"], 0, rong["B"], cao)]
    canh = []
    stt = [0]

    def eid():
        stt[0] += 1
        return f"c{stt[0]}"

    truoc = None
    for nid, lan, kieu, chu, *rest in chuoi:
        me = "LA" if lan == "A" else "LB"
        _, _, _, yn, hn, wn, vt = dat[nid]
        xn = MAIN_X + (MAIN_W - wn) // 2
        if kieu == "bat":
            body.append(o(nid, me, S_BAT, "", xn, yn, wn, hn))
        elif kieu == "ket":
            body.append(ket_thuc(nid, me, xn, yn))
        else:
            body.append(o(nid, me, KIEU[kieu], chu, xn, yn, wn, hn))

        tat_nhanh = [b if len(b) == 4 else (b[0], "alt", b[1], b[2])
                     for b in (rest[0] if rest else [])]
        for k, (nhan, bk, bchu, ket) in enumerate(tat_nhanh):
            bid = f"{nid}b{k}"
            by, bh = vt[k]
            body.append(o(bid, me, KIEU[bk], bchu, SIDE_X, by, SIDE_W, bh))
            canh.append(e(eid(), nid, bid, nhan, SANG_PHAI))
            if ket == "end":
                tid = f"{bid}k"
                body.append(ket_thuc(tid, me, TERM_X, by + (bh - TERM_H) // 2))
                canh.append(e(eid(), bid, f"{tid}_o", "", SANG_PHAI))
            else:
                canh.append(e(eid(), bid, ket.split(":", 1)[1], "", VONG_PHAI))

        if truoc:
            tk = [c for c in chuoi if c[0] == truoc][0]
            nhan = ""
            if tk[2] == "dec" and len(tk) > 4 and tk[4]:
                nhan = "Có" if tk[4][0][0] == "Không" else "Không"
            elif tk[2] == "dec":
                nhan = "Có"
            if dat[truoc][0] == lan:
                extra = DOC
            else:
                extra = SANG_PHAI if lan == "B" else SANG_TRAI
            dich = f"{nid}_o" if kieu == "ket" else nid
            canh.append(e(eid(), truoc, dich, nhan, extra))
        truoc = nid

    xml = ('<mxfile host="app.diagrams.net">\n'
           f'  <diagram name="{esc(tieu_de)}" id="{ten_tep}">\n'
           '    <mxGraphModel dx="1422" dy="800" grid="1" gridSize="10" guides="1" '
           'tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" '
           'pageWidth="827" pageHeight="1169" math="0" shadow="0">\n'
           '      <root>\n        <mxCell id="0"/>\n        <mxCell id="1" parent="0"/>\n'
           + "".join(body) + "".join(canh) +
           '      </root>\n    </mxGraphModel>\n  </diagram>\n</mxfile>\n')
    DICH.mkdir(parents=True, exist_ok=True)
    (DICH / ten_tep).write_text(xml, encoding="utf-8")
    print(f"{ten_tep:32s} {len(chuoi):2d} nut  {rong['A']}+{rong['B']} x {cao:5d}  "
          f"{len(xml) / 1024:5.1f} KB")


# ═══ UC003 ═══════════════════════════════════════════════════════════════════
ve("uc003-quan-ly-nguoi-dung.drawio", "UC003 Quan ly nguoi dung va phan quyen",
   "Quản trị viên", "Hệ thống", [
    ("n0", "A", "bat", ""),
    ("n1", "A", "act", '1. Chọn chức năng "Mời thành viên".'),
    ("n2", "A", "act", "2. Nhập thư điện tử và chọn vai trò cho người được mời."),
    ("n3", "A", "act", '3. Nhấn nút "Gửi lời mời".'),
    ("n4", "B", "act", "4. Kiểm tra số người dùng hiện tại so với hạn mức của gói dịch vụ."),
    ("n5", "B", "dec", "Còn hạn mức người dùng của gói?", [
        ("Không", "exc", "4.1. Từ chối thao tác, hiển thị hạn mức hiện tại và đề xuất nâng cấp "
                         "gói dịch vụ.", "end")]),
    ("n6", "B", "dec", "Thư điện tử chưa thuộc về người dùng nào?", [
        ("Không", "exc", "5.1. Thông báo thư điện tử đã tồn tại, đề xuất chỉnh sửa vai trò của "
                         "tài khoản hiện có.", "end")]),
    ("n7", "B", "act", "6. Tạo bản ghi người dùng ở trạng thái chờ xác nhận, gắn với định danh "
                       "doanh nghiệp."),
    ("n8", "B", "act", "7. Gửi thư mời kèm liên kết thiết lập mật khẩu có thời hạn."),
    ("n9", "B", "dec", "Dịch vụ gửi thư trả về thành công?", [
        ("Không", "exc", "7.1. Giữ tài khoản ở trạng thái chờ xác nhận. Quản trị viên gửi lại "
                         "lời mời, liên kết cũ hết hiệu lực.", "to:n8")]),
    ("n10", "B", "act", "8. Ghi nhận thao tác vào nhật ký kiểm toán."),
    ("n11", "B", "ok", "9. Cập nhật danh sách người dùng trên giao diện."),
    ("n12", "B", "ket", ""),
])

# ═══ UC009 ═══════════════════════════════════════════════════════════════════
ve("uc009-nhung-web-widget.drawio", "UC009 Nhung Web Widget vao website",
   "Quản trị viên", "Hệ thống", [
    ("n0", "A", "bat", ""),
    ("n1", "A", "act", "1. Mở màn hình quản lý Web Widget."),
    ("n2", "B", "act", "2. Hiển thị tùy chọn màu chủ đạo, vị trí hiển thị, lời chào và ảnh đại "
                       "diện."),
    ("n3", "A", "act", "3. Tùy chỉnh giao diện khung chat."),
    ("n4", "B", "act", "4. Hiển thị khung xem trước theo thời gian thực.", [
        ("Sửa sau khi đã nhúng", "4.1. Áp dụng thay đổi ngay, không cần sinh lại mã nhúng vì "
                                 "cấu hình được đọc động từ máy chủ.", "to:n5")]),
    ("n5", "A", "act", "5. Nhập danh sách tên miền được phép nhúng."),
    ("n6", "A", "act", '6. Nhấn nút "Sinh mã nhúng".'),
    ("n7", "B", "act", "7. Sinh khóa công khai gắn với doanh nghiệp và lưu danh sách tên miền."),
    ("n8", "B", "act", "8. Hiển thị đoạn mã thẻ script kèm nút sao chép nhanh."),
    ("n9", "A", "act", "9. Dán đoạn mã vào website của doanh nghiệp."),
    ("n10", "B", "act", "10. Khi khung chat khởi tạo, đối chiếu tên miền gốc với danh sách được "
                        "phép."),
    ("n11", "B", "dec", "Tên miền gốc nằm trong danh sách được phép?", [
        ("Không", "exc", "10.1. Từ chối khởi tạo khung chat, ghi nhận nỗ lực truy cập kèm tên "
                         "miền vào nhật ký.", "end")]),
    ("n12", "B", "dec", "Thuê bao còn hiệu lực?", [
        ("Không", "exc", "11.1. Hiển thị thông báo dịch vụ tạm ngừng, không tiếp nhận tin nhắn "
                         "mới.", "end")]),
    ("n13", "B", "dec", "Khách đã có phiên trước đó trên cùng trình duyệt?", [
        ("Có", "alt", "11.2. Khôi phục phiên cũ và hiển thị lại lịch sử hội thoại gần nhất.",
         "to:n15")]),
    ("n14", "B", "act", "11. Khởi tạo phiên khách ẩn danh và tải cấu hình giao diện."),
    ("n15", "B", "ok", "12. Hiển thị khung chat, phiên khách gắn đúng định danh doanh nghiệp."),
    ("n16", "B", "ket", ""),
])

# ═══ UC012 ═══════════════════════════════════════════════════════════════════
ve("uc012-hop-thu-hop-nhat.drawio", "UC012 Xem hop thu hop nhat",
   "Nhân viên", "Hệ thống", [
    ("n0", "A", "bat", ""),
    ("n1", "A", "act", "1. Mở màn hình hộp thư hợp nhất."),
    ("n2", "B", "act", "2. Truy vấn hội thoại trong phạm vi doanh nghiệp, sắp xếp theo thời "
                       "điểm tin nhắn cuối."),
    ("n3", "B", "dec", "Doanh nghiệp đã phát sinh hội thoại nào?", [
        ("Không", "alt", "2.1. Hiển thị trạng thái chưa có dữ liệu kèm hướng dẫn nhúng khung "
                         "chat hoặc kết nối kênh.", "end")]),
    ("n4", "B", "act", "3. Hiển thị danh sách kèm kênh, trích tin nhắn cuối, trạng thái và "
                       "người phụ trách."),
    ("n5", "B", "act", "4. Mở kết nối thời gian thực để cập nhật khi có tin nhắn mới."),
    ("n6", "B", "dec", "Kết nối thời gian thực còn được giữ?", [
        ("Không", "exc", "4.1. Tự động kết nối lại và đồng bộ các tin nhắn phát sinh trong lúc "
                         "mất kết nối.", "to:n5")]),
    ("n7", "A", "act", "5. Lọc theo trạng thái, kênh, người phụ trách hoặc thẻ đã gắn."),
    ("n8", "B", "act", "6. Trả về danh sách đã lọc theo cơ chế phân trang bằng con trỏ."),
    ("n9", "A", "act", "7. Chọn một hội thoại để xem chi tiết."),
    ("n10", "B", "dec", "Hội thoại đang được nhân viên khác xem?", [
        ("Có", "alt", "8.1. Hiển thị chỉ báo cho biết đang có người khác xử lý hội thoại này.",
         "to:n11")]),
    ("n11", "B", "act", "8. Hiển thị tin nhắn theo thứ tự thời gian, phân biệt khách hàng, tác "
                        "tử AI và nhân viên.", [
        ("Rất nhiều tin nhắn", "8.2. Chỉ tải các tin gần nhất, cho phép cuộn lên để tải thêm "
                               "theo con trỏ.", "to:n12")]),
    ("n12", "B", "act", "9. Hiển thị tóm tắt hội thoại do tác tử AI sinh và thông tin khách "
                        "hàng."),
    ("n13", "B", "ok", "10. Đánh dấu hội thoại là đã đọc."),
    ("n14", "B", "ket", ""),
])

# ═══ UC026 ═══════════════════════════════════════════════════════════════════
ve("uc026-tom-tat-hoi-thoai.drawio", "UC026 Tom tat noi dung hoi thoai",
   "Tác tử AI", "Hệ thống", [
    ("n0", "A", "bat", ""),
    ("n1", "A", "act", "1. Nhận sự kiện kích hoạt: chuyển giao nhân viên, kết thúc hội thoại "
                       "hoặc đạt ngưỡng số lượt.", [
        ("Nhân viên yêu cầu", "1.1. Tóm tắt lại theo yêu cầu thủ công, không chờ điều kiện kích "
                              "hoạt tự động.", "to:n2")]),
    ("n2", "A", "act", "2. Nạp các lượt hội thoại trong phạm vi cần tóm tắt."),
    ("n3", "A", "dec", "Hội thoại vượt cửa sổ ngữ cảnh của mô hình?", [
        ("Có", "alt", "2.1. Tóm tắt theo từng phần rồi tổng hợp các phần thành bản cuối cùng.",
         "to:n5")]),
    ("n4", "A", "act", "3. Gọi mô hình ngôn ngữ sinh tóm tắt có cấu trúc: nhu cầu chính, thông "
                       "tin đã cung cấp, vấn đề chưa giải quyết, bước tiếp theo."),
    ("n5", "A", "dec", "Mô hình ngôn ngữ trả về kết quả hợp lệ?", [
        ("Không", "exc", "3.1. Giữ nguyên bản tóm tắt trước đó, hiển thị chỉ báo chưa cập nhật, "
                         "thử lại ở lần kích hoạt sau.", "end")]),
    ("n6", "B", "act", "4. Lưu bản tóm tắt kèm thời điểm sinh và phiên bản mô hình đã dùng.", [
        ("Có dữ liệu nhạy cảm", "4.1. Giữ thông tin cần cho nghiệp vụ, không lặp lại dữ liệu "
                                "định danh không cần thiết.", "to:n7")]),
    ("n7", "B", "ok", "5. Hiển thị bản tóm tắt ở đầu khung hội thoại cho nhân viên."),
    ("n8", "B", "act", "6. Ghi chi phí và độ trễ của lượt tóm tắt vào bản ghi tương tác."),
    ("n9", "B", "ket", ""),
])

# ═══ UC029 ═══════════════════════════════════════════════════════════════════
ve("uc029-trich-xuat-tin-hieu.drawio", "UC029 Trich xuat tin hieu quan tam",
   "Tác tử AI", "Hệ thống", [
    ("n0", "A", "bat", ""),
    ("n1", "A", "act", "1. Nhận sự kiện kết thúc lượt hội thoại từ hàng đợi, xử lý bất đồng bộ."),
    ("n2", "A", "act", "2. Nạp nội dung hội thoại và bộ tín hiệu đã trích xuất ở lượt trước."),
    ("n3", "A", "dec", "Hội thoại có tín hiệu thương mại?", [
        ("Không", "alt", "3.1. Ghi bộ tín hiệu rỗng, không kích hoạt chấm điểm nhằm tiết kiệm "
                         "chi phí gọi mô hình.", "end")]),
    ("n4", "A", "act", "4. Gọi mô hình ngôn ngữ với lời nhắc yêu cầu đầu ra theo lược đồ có "
                       "ràng buộc."),
    ("n5", "A", "act", "5. Trích xuất sản phẩm quan tâm, khoảng ngân sách, mức độ khẩn cấp, "
                       "thông tin liên hệ và các phản đối.", [
        ("Ngân sách mơ hồ", "5.1. Lưu dưới dạng khoảng giá trị kèm mức độ chắc chắn thấp thay "
                            "vì quy về một con số.", "to:n6")]),
    ("n6", "B", "dec", "Đầu ra hợp lệ theo lược đồ?", [
        ("Không", "exc", "6.1. Thử lại một lần với lời nhắc siết chặt hơn; vẫn lỗi thì bỏ qua "
                         "lượt này, giữ bộ tín hiệu cũ và ghi nhật ký.", "end")]),
    ("n7", "B", "act", "7. Hợp nhất với bộ tín hiệu trước đó, ưu tiên thông tin mới hơn.", [
        ("Tín hiệu mâu thuẫn", "7.1. Giữ cả hai giá trị kèm dấu thời gian, ưu tiên giá trị mới "
                               "hơn khi tính điểm.", "to:n8")]),
    ("n8", "B", "act", "8. Lưu bộ tín hiệu gắn với hội thoại và khách hàng kèm thời điểm."),
    ("n9", "B", "ok", "9. Phát sự kiện tín hiệu đã cập nhật để kích hoạt chấm điểm."),
    ("n10", "B", "ket", ""),
])

# ═══ UC030 ═══════════════════════════════════════════════════════════════════
ve("uc030-cham-diem-lead.drawio", "UC030 Cham diem khach hang tiem nang",
   "Tác tử AI", "Hệ thống", [
    ("n0", "A", "bat", ""),
    ("n1", "A", "act", "1. Nhận sự kiện tín hiệu đã cập nhật."),
    ("n2", "A", "act", "2. Dựng vector đặc trưng từ tín hiệu và hành vi: số lượt trao đổi, thời "
                       "lượng hội thoại, kênh liên hệ."),
    ("n3", "A", "act", "3. Chuẩn hóa đặc trưng theo bộ tham số lưu cùng phiên bản mô hình."),
    ("n4", "A", "dec", "Mô hình học máy đang hoạt động?", [
        ("Không", "exc", "4.1. Dùng bảng điểm theo luật làm phương án dự phòng, đánh dấu phiên "
                         "bản trong bản ghi điểm là bản luật.", "to:n6")]),
    ("n5", "A", "act", "4. Tính điểm tiềm năng bằng mô hình đang hoạt động."),
    ("n6", "A", "act", "5. Xác định ba yếu tố đóng góp nhiều nhất vào giá trị điểm."),
    ("n7", "B", "act", "6. Lưu bản ghi điểm gồm giá trị, phiên bản, vector đặc trưng, ba yếu tố "
                       "và thời điểm tính. Bản ghi cũ giữ làm lịch sử.", [
        ("Xem lịch sử điểm", "6.1. Hiển thị các bản ghi điểm theo thời gian kèm ba yếu tố đóng "
                             "góp của từng lần chấm.", "end")]),
    ("n8", "B", "act", "7. So sánh điểm với ngưỡng đã cấu hình của doanh nghiệp."),
    ("n9", "B", "dec", "Điểm vượt ngưỡng của doanh nghiệp?", [
        ("Không", "alt", "8.1. Chỉ lưu bản ghi điểm, không tạo Lead tự động.", "end")]),
    ("n10", "B", "ok", "8. Phát sự kiện điểm đã cập nhật để tạo Lead tự động."),
    ("n11", "B", "ket", ""),
])

# ═══ UC034 ═══════════════════════════════════════════════════════════════════
ve("uc034-quan-ly-deal-pheu.drawio", "UC034 Quan ly Deal theo pheu ban hang",
   "Người dùng", "Hệ thống", [
    ("n0", "A", "bat", ""),
    ("n1", "A", "act", "1. Mở bảng phễu bán hàng."),
    ("n2", "B", "act", "2. Hiển thị cột theo từng giai đoạn, mỗi thẻ là một cơ hội kèm giá trị "
                       "và ngày dự kiến chốt.", [
        ("Tùy chỉnh giai đoạn", "2.1. Hiển thị phễu theo cấu hình riêng của doanh nghiệp và ánh "
                                "xạ các cơ hội hiện có.", "to:n3")]),
    ("n3", "B", "act", "3. Hiển thị tổng giá trị và số lượng cơ hội ở đầu mỗi cột."),
    ("n4", "A", "act", "4. Kéo thả một thẻ sang giai đoạn khác."),
    ("n5", "B", "dec", "Giai đoạn đích là thắng hoặc thua?", [
        ("Có", "alt", "4.1. Yêu cầu nhập lý do; lý do thua được lưu làm dữ liệu phân tích cho "
                      "báo cáo bán hàng.", "to:n6")]),
    ("n6", "B", "act", "5. Kiểm tra chuyển giai đoạn hợp lệ và các điều kiện bắt buộc của giai "
                       "đoạn đích."),
    ("n7", "B", "dec", "Đủ thông tin bắt buộc của giai đoạn đích?", [
        ("Không", "exc", "5.1. Mở hộp thoại yêu cầu bổ sung, ví dụ giá trị dự kiến; chỉ chuyển "
                         "giai đoạn sau khi đủ dữ liệu.", "to:n6")]),
    ("n8", "B", "act", "6. Cập nhật giai đoạn và ghi nhận thời điểm chuyển để tính thời gian "
                       "nằm ở mỗi giai đoạn.", [
        ("Quá ngày dự kiến chốt", "6.1. Đánh dấu nổi bật trên bảng phễu và gửi thông báo nhắc "
                                  "tới người phụ trách.", "to:n9")]),
    ("n9", "B", "act", "7. Ghi sự kiện và cập nhật số liệu phễu chuyển đổi."),
    ("n10", "A", "act", "8. Chọn một cơ hội để xem chi tiết."),
    ("n11", "B", "ok", "9. Hiển thị thông tin cơ hội, hoạt động chăm sóc, Lead nguồn và liên "
                       "kết tới hội thoại gốc."),
    ("n12", "B", "ket", ""),
])

# ═══ UC039 ═══════════════════════════════════════════════════════════════════
ve("uc039-bao-cao-hieu-qua-ai.drawio", "UC039 Xem bao cao hieu qua va chi phi AI",
   "Quản trị viên", "Hệ thống", [
    ("n0", "A", "bat", ""),
    ("n1", "A", "act", "1. Mở báo cáo hiệu quả tác tử AI."),
    ("n2", "B", "act", "2. Hiển thị tỉ lệ xử lý trọn vẹn, tỉ lệ từ chối trả lời và tỉ lệ chuyển "
                       "giao kèm lý do.", [
        ("Đổi mô hình giữa kỳ", "2.1. Tách số liệu theo từng phiên bản mô hình để bảo đảm việc "
                                "so sánh là công bằng.", "to:n3")]),
    ("n3", "B", "act", "3. Hiển thị tỉ lệ phản hồi tích cực, tách riêng nhân viên và khách "
                       "hàng."),
    ("n4", "B", "act", "4. Hiển thị phân bố lượt theo nhánh: truy hồi tri thức, gọi công cụ, "
                       "hỏi lại làm rõ và chuyển giao."),
    ("n5", "B", "act", "5. Hiển thị số token tiêu thụ và chi phí quy đổi theo ngày, kèm chi phí "
                       "trung bình mỗi hội thoại.", [
        ("Chi phí tăng bất thường", "exc",
         "5.1. Đánh dấu cảnh báo, chỉ rõ ngày phát sinh và nhánh chiếm tỉ trọng chi phí lớn "
         "nhất.", "to:n6")]),
    ("n6", "B", "act", "6. Hiển thị độ trễ trung bình và các mốc phân vị theo từng chặng xử "
                       "lý.", [
        ("Độ trễ vượt ngưỡng", "exc",
         "6.1. Chỉ rõ chặng gây chậm nhằm phục vụ việc tối ưu.", "to:n7")]),
    ("n7", "A", "act", "7. Lọc theo khoảng thời gian, kênh hoặc phiên bản mô hình đã sử dụng."),
    ("n8", "B", "dec", "Khoảng thời gian lọc có lượt xử lý nào?", [
        ("Không", "alt", "8.1. Hiển thị trạng thái chưa có dữ liệu thay vì các ô số bằng "
                         "không.", "to:n10")]),
    ("n9", "B", "act", "8. Cập nhật toàn bộ báo cáo theo điều kiện lọc."),
    ("n10", "A", "act", "9. Xem danh sách khoảng trống tri thức từ các lượt từ chối trả lời."),
    ("n11", "B", "ok", "10. Hiển thị danh sách sắp xếp theo tần suất, kèm liên kết bổ sung tài "
                       "liệu tương ứng."),
    ("n12", "B", "ket", ""),
])
