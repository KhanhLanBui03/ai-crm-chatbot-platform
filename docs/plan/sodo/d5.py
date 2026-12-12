import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib_sodo import nut, vung, noi_mau, trang, MAU

V, A, N = [], [], []
VW, VH = 1180, 980

V.append(vung( 60, 180, 1060, 190, "HAI LÀN CHẠY SONG SONG", "suyluan"))

N.append(nut(590,  90, "Câu hỏi của khách", None, "user", "khach"))
N.append(nut(320, 260, "Làn vector", "bge-m3 INT8 → pgvector HNSW · 30 ứng viên",
             "robot", "suyluan"))
N.append(nut(870, 260, "Làn từ khoá", "ts_vector bỏ dấu → BM25 · 30 ứng viên",
             "search", "cong"))
N.append(nut(590, 450, "Hợp nhất RRF, k = 60", "chỉ dùng thứ hạng, không chuẩn hoá điểm",
             "pipeline", "ai"))
N.append(nut(590, 590, "Giữ 12 ứng viên đầu", None, "file", "dulieu"))
N.append(nut(590, 720, "Bật ai-rerank ?", "cờ tính năng", "git-branch", "cong"))
N.append(nut(260, 860, "bge-reranker-v2-m3", "cross-encoder · còn top 5",
             "robot", "suyluan"))
N.append(nut(920, 860, "Lấy thẳng top 5", "đường chạy mặc định", "file", "dulieu"))

TIM, NGOC, CAM, LUC, CHAM = (MAU["khach"], MAU["suyluan"], MAU["cong"],
                             MAU["ai"], MAU["dulieu"])
A.append(noi_mau([(566, 114), (566, 150), (320, 150), (320, 236)], TIM))
A.append(noi_mau([(614, 114), (614, 150), (870, 150), (870, 236)], TIM))
A.append(noi_mau([(320, 284), (320, 400), (566, 400), (566, 426)], NGOC))
A.append(noi_mau([(870, 284), (870, 400), (614, 400), (614, 426)], CAM))
A.append(noi_mau([(590, 474), (590, 566)], LUC))
A.append(noi_mau([(590, 614), (590, 696)], CHAM))
A.append(noi_mau([(566, 744), (566, 800), (260, 800), (260, 836)], NGOC,
                 nhan="BẬT", nhan_at=(410, 796)))
A.append(noi_mau([(614, 744), (614, 800), (920, 800), (920, 836)], CHAM,
                 nhan="TẮT · MẶC ĐỊNH", nhan_at=(770, 796)))

html = trang(
    slug="tim-kiem-lai", eyebrow="Chương 4 · Hình 4.5",
    title="Tìm kiếm lai cho hỏi đáp tài liệu",
    subtitle="Hai làn chạy song song vì chúng hỏng theo hai kiểu khác nhau: làn vector bắt "
             "được cách diễn đạt khác nhau nhưng hay trượt mã sản phẩm và con số, làn từ khoá "
             "thì ngược lại. RRF hợp nhất bằng thứ hạng nên không phải so hai thang điểm vốn "
             "không cùng đơn vị. Kết quả cuối cùng là ngữ cảnh đưa vào mô hình ngôn ngữ.",
    desc="Sơ đồ đường ống tìm kiếm lai: làn vector và làn từ khoá hợp nhất bằng RRF rồi xếp "
         "hạng lại.",
    colophon="Nguồn: ADR-0006 · ai-service/src/ai/rag/retrieve/hybrid.py — 21/11/2026",
    vw=VW, vh=VH, body="\n".join(V + A + N))
pathlib.Path(__file__).with_name("d5.html").write_text(html, encoding="utf-8")
print("viet d5.html")
