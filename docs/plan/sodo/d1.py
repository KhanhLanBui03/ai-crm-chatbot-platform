import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib_sodo import nut, vung, noi_mau, trang, MAU

V, A, N = [], [], []
VW, VH = 1300, 820

# ── vùng gom nhóm ────────────────────────────────────────────────────────────
V.append(vung( 40, 150, 250, 360, "PHÍA KHÁCH", "khach"))
V.append(vung(330, 150, 160, 360, "CỔNG VÀO",   "cong"))
V.append(vung(530, 150, 160, 360, "NGHIỆP VỤ",  "nghiepvu"))
V.append(vung(730, 150, 180, 360, "DỊCH VỤ AI", "ai"))
V.append(vung(950, 150, 180, 360, "SUY LUẬN",   "suyluan"))
V.append(vung( 40, 610, 1090, 160, "DỮ LIỆU",   "dulieu"))

# ── thành phần ───────────────────────────────────────────────────────────────
N.append(nut(105, 240, "Khách",         "website doanh nghiệp", "user",       "khach"))
N.append(nut(105, 410, "Nhân viên CRM", None,                   "user",       "khach"))
N.append(nut(235, 240, "web-widget",    ":5174",                "desktop",    "khach"))
N.append(nut(235, 410, "web-dashboard", ":5173",                "monitoring", "khach"))

N.append(nut(410, 280, "gateway", ":8080", "gateway", "cong"))
N.append(nut(410, 430, "eureka",  ":8761", "world",   "cong"))

N.append(nut(610, 300, "java-core", ":8081", "server", "nghiepvu"))

N.append(nut(820, 250, "ai-service", ":8000", "api",  "ai"))
N.append(nut(820, 420, "ai-worker",  "chạy nền", "sync", "ai"))

N.append(nut(1040, 230, "ai-classify", ":8083", "robot", "suyluan"))
N.append(nut(1040, 330, "ai-embed",    ":8091", "robot", "suyluan"))
N.append(nut(1040, 430, "ai-rerank",   ":8082", "robot", "suyluan"))

N.append(nut(200, 680, "redis",    "phiên · khoá",  "cache",    "dulieu"))
N.append(nut(430, 680, "kafka",    "+ zookeeper",   "queue",    "dulieu"))
N.append(nut(680, 680, "postgres", "32 bảng · RLS · pgvector", "database", "dulieu"))
N.append(nut(940, 680, "rustfs",   "kho tệp S3",    "bucket",   "dulieu"))

# ── đường nối ────────────────────────────────────────────────────────────────
TIM, CAM, LAM, LUC, NGOC, CHAM = (MAU["khach"], MAU["cong"], MAU["nghiepvu"],
                                  MAU["ai"], MAU["suyluan"], MAU["dulieu"])

A.append(noi_mau([(129, 240), (211, 240)], TIM))
A.append(noi_mau([(129, 410), (211, 410)], TIM))
A.append(noi_mau([(259, 240), (300, 240), (300, 270), (386, 270)], CAM))
A.append(noi_mau([(259, 410), (300, 410), (300, 290), (386, 290)], CAM))
A.append(noi_mau([(434, 280), (586, 280)], LAM))
A.append(noi_mau([(634, 290), (680, 290), (680, 250), (796, 250)], LUC))

A.append(noi_mau([(844, 238), (890, 238), (890, 230), (1016, 230)], NGOC))
A.append(noi_mau([(844, 250), (920, 250), (920, 330), (1016, 330)], NGOC))
A.append(noi_mau([(844, 262), (905, 262), (905, 430), (1016, 430)], NGOC))

# xuống vùng dữ liệu
# mỗi đường phải KẾT THÚC trong bề ngang huy hiệu đích (tâm ± 24)
A.append(noi_mau([(610, 324), (610, 560), (680, 560), (680, 656)], CHAM,
                 nhan="JPA", nhan_at=(645, 556)))
A.append(noi_mau([(598, 324), (598, 590), (200, 590), (200, 656)], CHAM))
A.append(noi_mau([(820, 444), (820, 580), (940, 580), (940, 656)], CHAM))
A.append(noi_mau([(796, 262), (700, 262), (700, 614), (430, 614), (430, 656)], CHAM,
                 dash=True, nhan="SỰ KIỆN", nhan_at=(560, 610)))

html = trang(
    slug="trien-khai",
    eyebrow="Chương 4 · Hình 4.1",
    title="Kiến trúc triển khai",
    subtitle="Mười tám container trên hai tệp Compose, xếp theo đường đi của một yêu cầu: từ "
             "phía khách, qua cổng vào, tới nghiệp vụ, sang dịch vụ AI rồi các mô hình suy "
             "luận. Đường đứt là sự kiện ai.turn.completed gửi qua Kafka — lượt chat không "
             "chờ chặng này.",
    desc="Sơ đồ kiến trúc triển khai nền tảng chatbot AI cho CRM, gồm năm nhóm dịch vụ và "
         "một vùng lưu trữ.",
    colophon="Nguồn: docker-compose.yml · inference/compose.inference.yml — 21/11/2026",
    vw=VW, vh=VH, body="\n".join(V + A + N))

pathlib.Path(__file__).with_name("d1.html").write_text(html, encoding="utf-8")
print("viet d1.html")
