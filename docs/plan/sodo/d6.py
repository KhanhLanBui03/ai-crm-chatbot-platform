import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib_sodo import nut, vung, noi_mau, trang, MAU

V, A, N = [], [], []
VW, VH = 1320, 1000

V.append(vung( 60, 230, 920, 560, "WORKFLOW ci-module-ai",  "nghiepvu"))
V.append(vung( 90, 270, 260, 490, "job: ai-service",        "nghiepvu"))
V.append(vung( 390, 270, 260, 330, "job: inference",        "nghiepvu"))
V.append(vung( 690, 270, 260, 330, "job: rls-test",         "nghiepvu"))
V.append(vung(1020, 230, 240, 200, "WORKFLOW ci-java-core", "ai"))

N.append(nut(660,  90, "Đẩy mã / mở Pull Request", "vào nhánh develop", "git-branch", "khach"))

N.append(nut(220, 330, "Cú pháp, phụ thuộc", None, "terminal",  "nghiepvu"))
N.append(nut(220, 440, "ruff check",         None, "terminal",  "nghiepvu"))
N.append(nut(220, 550, "Build ảnh Docker",   None, "container", "nghiepvu"))
N.append(nut(220, 660, "Cổng 1 — sạch thư viện ML", "grep phải rỗng", "shield", "canhbao"))

N.append(nut(520, 330, "Cú pháp",            None, "terminal",  "nghiepvu"))
N.append(nut(520, 440, "Build ai-inference", None, "container", "nghiepvu"))
N.append(nut(520, 550, "Cổng 3 — không torch", None, "shield",  "canhbao"))

N.append(nut(820, 330, "Cài phụ thuộc",      None, "terminal", "nghiepvu"))
N.append(nut(820, 440, "Cổng 4 — cách ly tenant", "phải đỏ được", "lock", "canhbao"))
N.append(nut(820, 550, "Test còn lại",       None, "test",     "ai"))

N.append(nut(1140, 330, "mvn test", "Testcontainers · 312 ca", "test", "ai"))

N.append(nut(660, 900, "Tất cả xanh mới cho merge", None, "pipeline", "ai"))

TIM, LAM, DO, LUC = MAU["khach"], MAU["nghiepvu"], MAU["canhbao"], MAU["ai"]
# toả xuống bốn cột: bốn mức ngang 150/166/182/198, không mức nào cắt mức nào
# thoát ra từ hai CẠNH BÊN của huy hiệu, không đi qua đáy — nếu không sẽ cắt ngang nhãn
A.append(noi_mau([(636, 82), (220, 82), (220, 306)], LAM))
A.append(noi_mau([(636, 98), (520, 98), (520, 306)], LAM))
A.append(noi_mau([(684, 98), (820, 98), (820, 306)], LAM))
A.append(noi_mau([(684, 82), (1140, 82), (1140, 306)], LUC))

for x, ys in ((220, (354, 464, 574)), (520, (354, 464)), (820, (354, 464))):
    for y in ys:
        A.append(noi_mau([(x, y), (x, y + 52)], LAM))

# gom về đích, bốn mức ngang 810/826/842/858
A.append(noi_mau([(1140, 354), (1140, 810), (708, 810), (708, 876)], LUC))
A.append(noi_mau([( 820, 574), ( 820, 826), (684, 826), (684, 876)], LUC))
A.append(noi_mau([( 520, 574), ( 520, 842), (636, 842), (636, 876)], DO))
A.append(noi_mau([( 220, 684), ( 220, 858), (612, 858), (612, 876)], DO))

html = trang(
    slug="ci-cd", eyebrow="Chương 4 · Hình 4.6",
    title="Tích hợp liên tục và các cổng chặn",
    subtitle="Bốn cổng chặn không kiểm thứ chung chung, mà kiểm đúng những sai lầm mà đồ án "
             "này dễ mắc: lỡ kéo thư viện máy học vào dịch vụ web, ảnh phình do phụ thuộc "
             "không chặn trần, và rò rỉ dữ liệu giữa các doanh nghiệp. Cổng 2 — ảnh dưới "
             "400 MB — chạy ngay sau cổng 1 trong cùng job ai-service.",
    desc="Sơ đồ quy trình tích hợp liên tục với hai workflow, bốn job và bốn cổng chặn.",
    colophon="Nguồn: .github/workflows/ci.yml · ci-java-core.yml — 21/11/2026",
    vw=VW, vh=VH, body="\n".join(V + A + N))
pathlib.Path(__file__).with_name("d6.html").write_text(html, encoding="utf-8")
print("viet d6.html")
