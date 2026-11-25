import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib_sodo import nut, vung, noi_mau, trang, MAU

V, A, N = [], [], []
VW, VH = 1140, 940

V.append(vung(620, 560, 460, 300, "KHÔNG ĐỦ TỰ TIN", "canhbao"))

N.append(nut(430,  90, "Câu của khách", None, "user", "khach"))
N.append(nut(430, 230, "Tầng 1 — luật từ khoá", "khớp mẫu, không cần mô hình",
             "search", "nghiepvu"))
N.append(nut(150, 380, "Nhãn ý định", "độ tự tin 0,93 – 0,98", "file", "dulieu"))
N.append(nut(430, 380, "Tầng 2 — hồi quy logistic", "ONNX INT8 trên CPU · 1.024 chiều",
             "robot", "suyluan"))
N.append(nut(430, 530, "Ngưỡng τ = 0,65", None, "monitoring", "cong"))
N.append(nut(430, 680, "Nhãn của mô hình", None, "file", "dulieu"))
N.append(nut(850, 650, "Tầng 3 — bỏ phiếu trắng", "không đoán bừa", "alert", "canhbao"))
N.append(nut(850, 800, "CLARIFY — hỏi lại khách", "không gọi mô hình ngôn ngữ",
             "sync", "canhbao"))
N.append(nut(290, 830, "Chọn 1 trong 7 nhánh xử lý", None, "git-branch", "ai"))

TIM, LAM, NGOC, CAM, DO, LUC = (MAU["khach"], MAU["nghiepvu"], MAU["suyluan"],
                                MAU["cong"], MAU["canhbao"], MAU["ai"])
A.append(noi_mau([(430, 114), (430, 206)], TIM))
A.append(noi_mau([(406, 254), (406, 320), (150, 320), (150, 356)], LAM,
                 nhan="KHỚP LUẬT", nhan_at=(280, 316)))
A.append(noi_mau([(430, 254), (430, 356)], LAM, nhan="KHÔNG KHỚP", nhan_at=(430, 312)))
A.append(noi_mau([(430, 404), (430, 506)], NGOC))
A.append(noi_mau([(430, 554), (430, 656)], CAM, nhan="ĐẠT", nhan_at=(430, 612)))
A.append(noi_mau([(454, 530), (850, 530), (850, 626)], DO,
                 nhan="KHÔNG ĐẠT", nhan_at=(640, 526)))
A.append(noi_mau([(850, 674), (850, 776)], DO))
A.append(noi_mau([(150, 404), (150, 806), (266, 806)], LUC))
A.append(noi_mau([(430, 704), (430, 770), (314, 770), (314, 806)], LUC))

html = trang(
    slug="router", eyebrow="Chương 4 · Hình 4.4",
    title="Bộ phân loại ý định ba tầng",
    subtitle="Mỗi tin nhắn đi qua bộ phân loại trước mọi xử lý khác, để chọn nhánh rẻ nhất mà "
             "vẫn đủ đúng. Điểm thiết kế đáng chú ý là tầng ba: khi không đủ tự tin, hệ thống "
             "hỏi lại khách thay vì đoán bừa — một câu trả lời sai tốn kém hơn một câu hỏi lại.",
    desc="Sơ đồ bộ phân loại ý định ba tầng với cơ chế bỏ phiếu trắng khi độ tự tin dưới ngưỡng.",
    colophon="Nguồn: docs/report/bao-cao-uc022-router.md §3 · ADR-0019 — 21/11/2026",
    vw=VW, vh=VH, body="\n".join(V + A + N))
pathlib.Path(__file__).with_name("d4.html").write_text(html, encoding="utf-8")
print("viet d4.html")
