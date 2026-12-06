import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib_sodo import nut, vung, noi_mau, trang, MAU

V, A, N = [], [], []
VW, VH = 1220, 980

V.append(vung( 40, 150, 760, 700, "ĐƯỜNG CHẠY THẬT",     "nghiepvu"))
V.append(vung(850, 420, 310, 300, "KHI QUÊN SET LOCAL",  "canhbao"))

N.append(nut(220, 230, "Doanh nghiệp A", "JWT đã xác thực", "user", "khach"))
N.append(nut(600, 230, "Doanh nghiệp B", "JWT đã xác thực", "user", "khach"))
N.append(nut(410, 370, "java-core lấy tenant_id",
             "từ ngữ cảnh đã xác thực, không từ thân yêu cầu", "key", "nghiepvu"))
N.append(nut(220, 510, "SET LOCAL = A", "rồi SELECT * FROM contacts", "database", "nghiepvu"))
N.append(nut(600, 510, "SET LOCAL = B", "rồi SELECT * FROM contacts", "database", "nghiepvu"))
N.append(nut(410, 650, "Chính sách RLS trong PostgreSQL",
             "tenant_id = current_setting('app.tenant_id')", "shield", "canhbao"))
N.append(nut(220, 790, "Chỉ các dòng của A", None, "file", "dulieu"))
N.append(nut(600, 790, "Chỉ các dòng của B", None, "file", "dulieu"))

N.append(nut(1005, 500, "app.tenant_id rỗng", None,               "alert", "xam"))
N.append(nut(1005, 650, "Trả về 0 dòng",      "hỏng thì hỏng an toàn", "lock", "canhbao"))

TIM, LAM, DO, CHAM = MAU["khach"], MAU["nghiepvu"], MAU["canhbao"], MAU["dulieu"]
A.append(noi_mau([(220, 254), (220, 320), (398, 320), (398, 346)], TIM))
A.append(noi_mau([(600, 254), (600, 320), (422, 320), (422, 346)], TIM))
A.append(noi_mau([(398, 394), (398, 440), (220, 440), (220, 486)], LAM))
A.append(noi_mau([(422, 394), (422, 440), (600, 440), (600, 486)], LAM))
A.append(noi_mau([(220, 534), (220, 580), (398, 580), (398, 626)], LAM))
A.append(noi_mau([(600, 534), (600, 580), (422, 580), (422, 626)], LAM))
A.append(noi_mau([(398, 674), (398, 720), (220, 720), (220, 766)], DO))
A.append(noi_mau([(422, 674), (422, 720), (600, 720), (600, 766)], DO))
A.append(noi_mau([(1005, 524), (1005, 626)], DO))

html = trang(
    slug="cach-ly", eyebrow="Chương 4 · Hình 4.2",
    title="Cách ly dữ liệu giữa các doanh nghiệp",
    subtitle="Hai doanh nghiệp gửi đúng một câu lệnh SQL giống hệt nhau và nhận về hai tập dữ "
             "liệu khác nhau. Việc lọc nằm ở tầng cơ sở dữ liệu chứ không ở tầng ứng dụng — "
             "nên quên lọc thì không rò rỉ, mà trả về rỗng.",
    desc="Sơ đồ cách ly dữ liệu nhiều doanh nghiệp bằng Row Level Security của PostgreSQL.",
    colophon="Nguồn: ADR-0001 · TenantTransactionScope.java — 21/11/2026",
    vw=VW, vh=VH, body="\n".join(V + A + N))
pathlib.Path(__file__).with_name("d2.html").write_text(html, encoding="utf-8")
print("viet d2.html")
