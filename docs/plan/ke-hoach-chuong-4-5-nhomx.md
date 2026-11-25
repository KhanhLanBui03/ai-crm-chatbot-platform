# Kế hoạch viết lại Chương 4 và Chương 5 — báo cáo NhomX

> Lập ngày 21/11/2026. Đối tượng: tài liệu `docs/NhomX_Nguyễn Quốc Phúc_Bùi Khánh Lân.docx`.
>
> **Bối cảnh:** chương 4 và 5 hiện tại viết về ứng dụng theo dõi sức khoẻ *HealthCareNow*
> (IoT vòng đeo tay, RabbitMQ, MongoDB, app Expo). Kế hoạch này thay toàn bộ hai chương đó bằng
> nội dung của nền tảng **chatbot AI cho CRM** trong repo này.
>
> **Nguyên tắc:** mọi con số trong hai chương phải là số đã đo, kèm chỗ tái lập. Chưa đo thì ghi
> "chưa đo" — không ước lượng, không mượn số của dự án khác.

---

## 0. Vật liệu đã có sẵn trong repo

| Loại | Số lượng | Ở đâu |
|---|---|---|
| Ảnh chụp màn hình thật | 76 tệp PNG | `docs/report/` |
| Quyết định kiến trúc (ADR) | 24 tệp | `docs/adr/` |
| Sơ đồ ERD (Mermaid) | 10 sơ đồ, 32 bảng | `docs/erd-mermaid.md` |
| Hợp đồng API/sự kiện | 8 tài liệu | `docs/contracts/`, `docs/openapi/`, `docs/events/` |
| Báo cáo thực nghiệm router | có số đo + lệnh tái lập | `docs/report/bao-cao-uc022-router.md` |
| Dịch vụ chạy thật | 15 container | `docker-compose.yml` |

Nghĩa là hai chương này **không phải bịa gì cả** — chỉ là sắp xếp lại thứ đã có.

---

## 1. CHƯƠNG 4 — THIẾT KẾ VÀ HIỆN THỰC

Giữ nguyên bộ khung 3 mục của bản cũ để không phá mục lục, chỉ thay ruột.

### 4.1 Kiến trúc triển khai hệ thống

#### 4.1.1 Tổng quan kiến trúc microservice

Liệt kê 15 container theo 5 tầng, mỗi tầng nói rõ *vì sao tách ra*:

| Tầng | Container | Vai trò |
|---|---|---|
| Cổng vào | `gateway` (Spring Cloud Gateway) | điểm vào duy nhất, định tuyến, CORS |
| Khám phá dịch vụ | `eureka-server` | đăng ký/tìm dịch vụ (ADR-0004) |
| Nghiệp vụ | `java-core` (Spring Boot 3.3 / Java 21) | mặt tiền **duy nhất** của dashboard (ADR-0014) |
| AI | `ai-service` (FastAPI), `ai-worker`, `inference` | hội thoại, nạp tài liệu, phân loại ý định |
| Giao diện | `web-dashboard` (React + Vite), `web-widget` | màn hình nhân viên, khung chat nhúng |
| Dữ liệu | `postgres` (pgvector), `redis`, `kafka` + `zookeeper`, `rustfs` | lưu trữ, hàng đợi, kho tệp |
| Quan sát | `prometheus`, `grafana` | chỉ số, bảng theo dõi |

Ba điểm phải nhấn, vì đây là chỗ đồ án khác người:

1. **`ai-service` không được ghi thẳng bảng nghiệp vụ** (ADR-0002). Muốn đổi dữ liệu CRM thì gọi
   REST của `java-core` hoặc bắn sự kiện Kafka. Lý do: giữ một nơi duy nhất chịu trách nhiệm về
   tính đúng của dữ liệu khách hàng.
2. **`ai-service` không được chứa thư viện máy học** (luật 5). Mô hình chạy ở `inference` riêng.
   Lý do: ảnh `ai-service` giữ ~235 MB thay vì 1,3 GB, khởi động nhanh, cập nhật độc lập.
3. **Mọi truy vấn đều lọc theo doanh nghiệp ở tầng cơ sở dữ liệu**, không tin tầng ứng dụng (ADR-0001).

> **SƠ ĐỒ 1 — `docs/report/sodo1-trien-khai.png`** ✅ đã vẽ. 15 container, nhóm theo tầng, mũi tên chỉ
> hướng gọi, ghi rõ cổng. Đánh dấu đường đứt nét cho giao tiếp bất đồng bộ qua Kafka.

#### 4.1.2 Cách ly dữ liệu giữa các doanh nghiệp

Đây là phần "lõi" của đề tài nhiều doanh nghiệp dùng chung một hệ thống — nên tách riêng một mục.

- Mỗi bảng bật Row Level Security; chính sách đọc biến phiên `app.tenant_id`.
- Mỗi giao dịch đặt `SET LOCAL app.tenant_id` **trong cùng transaction** với câu truy vấn.
- Hai vai trò: `crm_app` (chạy thật, chịu RLS) và `crm_owner` (chủ sở hữu, bỏ qua RLS — chỉ dùng
  cho migration).
- `tenant_id` **luôn** lấy từ ngữ cảnh đã xác thực, không bao giờ từ thân yêu cầu hay query string.

> **SƠ ĐỒ 2 — `docs/report/sodo2-cach-ly-tenant.png`** ✅ đã vẽ. Hai doanh nghiệp A/B cùng một bảng, cùng một câu
> SQL, ra hai tập kết quả khác nhau. Kèm ô "điều gì xảy ra nếu quên SET LOCAL".

Dẫn chứng: CI có **một job riêng chỉ để chạy test cách ly tenant**, tách khỏi test chức năng, kèm
ghi chú trong workflow rằng job này *phải đỏ được* — cố tình làm hỏng một ca rồi đẩy nhánh nháp để
kiểm. Job xanh mà không bao giờ đỏ được là job vô dụng.

#### 4.1.3 Luồng xử lý một lượt chat

Kể từ lúc khách gõ chữ tới lúc số liệu lên bảng phân tích.

> **SƠ ĐỒ 3 — `docs/report/sodo3-luot-chat.png`** ✅ đã vẽ. Các bên: Khách → `web-widget` → `gateway` →
> `java-core` → `ai-service` → `inference` (phân loại ý định) → `postgres`/pgvector (tìm tài liệu)
> → LLM → trả lời. Nhánh phụ: bắn `ai.turn.completed` lên Kafka → `java-core` cộng vào
> `analytics.metrics_daily`.

Nhấn hai chỗ:
- Sự kiện Kafka **không chở nội dung chat** (dữ liệu cá nhân, NĐ 13) — chỉ chở số đo.
- Phát sự kiện chạy nền, không để khách chờ: Kafka chết thì mất số liệu lượt đó, nhưng câu trả lời
  vẫn về đúng hạn.

#### 4.1.4 Phân loại ý định và định tuyến

> **SƠ ĐỒ 4 — `docs/report/sodo4-router-3-tang.png`** ✅ đã vẽ. Tầng 1 luật từ khoá → Tầng 2 mô hình ONNX INT8 → ngưỡng τ = 0,65 → dưới ngưỡng thì bỏ
> phiếu trắng, hỏi lại khách.

Mục tiêu thiết kế: để ≥ 55% số lượt **không phải gọi mô hình ngôn ngữ**, vì gọi LLM tốn khoảng
2.500 ms và tính tiền, còn router chạy trên CPU vài mili-giây.

#### 4.1.5 Tìm kiếm lai cho hỏi đáp tài liệu

> **SƠ ĐỒ 5 — `docs/report/sodo5-tim-kiem-lai.png`** ✅ đã vẽ. Câu hỏi → song song (tìm toàn văn tiếng Việt không dấu +
> tìm theo vector pgvector) → hợp nhất bằng RRF → xếp lại bằng reranker → đưa vào ngữ cảnh LLM.
> Theo ADR-0006 và ADR-0007.

#### 4.1.6 Quy trình tự động hoá CI/CD

Hai workflow: `ci-java-core` và `ci-module-ai`. Điểm đáng viết không phải "có CI", mà là **các cổng
chặn được thiết kế để bắt đúng loại sai lầm mà đồ án này dễ mắc**:

| Cổng chặn | Chặn điều gì |
|---|---|
| `grep` thư viện ML trong ảnh `ai-service` phải rỗng | lỡ kéo `onnxruntime`/`torch` vào dịch vụ web |
| Dung lượng ảnh < 400 MB | ảnh phình do phụ thuộc không chặn trần |
| `ruff check src tests` | lỗi cú pháp, biến thừa, import vòng |
| Job test cách ly tenant tách riêng | rò rỉ dữ liệu giữa các doanh nghiệp |

> **SƠ ĐỒ 6 — `docs/report/sodo6-ci-cd.png`** ✅ đã vẽ. Push → 2 workflow chạy song song → các bước và cổng chặn
> → merge vào develop.

**Ví dụ thật nên đưa vào báo cáo** (đây là chỗ ghi điểm, vì nó cho thấy cổng chặn *có tác dụng*):
ngày 13/11/2026, thư viện `pymupdf` tự lên bản 2.x kéo theo `onnxruntime`; không ai sửa dòng mã nào
nhưng ảnh `ai-service` phình từ 232 MB lên 1,3 GB. Cổng chặn bắt được, đã ghim `pymupdf < 2`.

---

### 4.2 Giao diện và chức năng người dùng

Dùng **ảnh thật đã có**, không vẽ lại mockup. Chia 6 nhóm theo hành trình sử dụng.

#### (a) Khung chat nhúng trên website khách hàng

| Ảnh | Nội dung |
|---|---|
| `scr018-cau-hinh-widget.png` | doanh nghiệp tuỳ biến màu, lời chào |
| `scr018-ma-nhung-that.png` | đoạn mã nhúng sinh ra |
| `scr-widget-chat-ai.png` | khách hỏi, AI trả lời |
| `scr-widget-khoi-phuc-lich-su.png` | tải lại trang vẫn giữ hội thoại |
| `scr-widget-chan-ten-mien-la.png` | nhúng ở tên miền chưa đăng ký thì không hiện |

Ảnh cuối đáng một đoạn riêng: đây là **kiểm soát truy cập ở phía khách**, không phải lỗi hiển thị.

#### (b) Chuyển cho nhân viên và để lại thông tin

`scr-widget-chuyen-nhan-vien.png`, `scr-widget-de-lai-thong-tin.png`,
`scr-widget-da-ghi-nhan-thong-tin.png`, `scr-widget-nhan-tin-nhan-vien.png`,
`scr-widget-khach-moi-trong-danh-ba.png`

Mạch kể: AI không trả lời được → đề nghị gặp người → khách để lại số điện thoại → **tự động thành
một liên hệ trong danh bạ**. Đây là chỗ chatbot nối vào CRM, nên nhấn.

#### (c) Hộp thư của nhân viên

`scr019-hop-thu-sang.png` / `scr019-hop-thu-toi.png` (giao diện sáng–tối),
`scr020-nhan-vien-tra-loi.png`, `scr020-ai-tu-choi-tra-loi.png`, `scr020-da-dong.png`,
`scr021-giao-cho.png`, `scr021-tu-giao-cho-lan.png`, `scr021-qua-han-canh-bao.png`,
`scr021-tra-ve-hang-cho.png`

#### (d) Khách hàng, danh bạ, thẻ, ghi chú

`scr024-ho-so-khach.png`, `scr026-danh-ba.png`, `scr026-tim-khong-dau.png`,
`scr027-canh-bao-trung.png`, `scr028-tong-quan-the.png`, `scr028-ghi-chu.png`,
`scr026-gan-the-hang-loat.png`

`scr026-tim-khong-dau.png` đáng một đoạn: gõ "giao hang" tìm ra "giao hàng" — xử lý tiếng Việt
không dấu ở tầng cơ sở dữ liệu bằng cột sinh tự động.

#### (e) Lead, Deal, phễu bán hàng

`scr042-lead-tu-hoi-thoai.png` (quan trọng nhất — lead sinh ra **từ hội thoại chatbot**),
`scr041-danh-sach-lead.png`, `scr042-chuyen-lead-thanh-deal.png`, `scr044-bang-pheu.png`,
`scr044-keo-vao-thua-chon-ly-do.png`, `scr045-chi-tiet-deal-lich-su.png`,
`scr047-viec-cua-toi.png`

#### (f) Màn hình quản trị và phân tích

`scr051-hieu-qua-ai.png`, `scr052-chu-de-hoi-thoai.png`, `scr055-canh-bao-an-toan.png`,
`scr014-han-muc-su-dung.png`, `scr015-muc-su-dung-theo-kenh.png`, `scr054-nhat-ky-kiem-toan.png`

**Ảnh còn thiếu, cần chụp bổ sung:**
- Bảng Grafana (có container nhưng chưa có ảnh)
- Bảng đăng ký dịch vụ của Eureka
- Màn hình nạp tài liệu vào kho tri thức (UC018/UC020)

---

### 4.3 Kiểm thử hệ thống

#### 4.3.1 Chiến lược

Ba tầng, nói rõ **vì sao không mock cơ sở dữ liệu**: RLS là một tính năng của Postgres, mock đi thì
test không còn chứng minh được điều cần chứng minh. Nên test tích hợp chạy trên Postgres và Kafka
thật qua Testcontainers.

| Module | Số tệp test |
|---|---|
| `java-core` | 26 |
| `ai-service` | 52 |
| `inference` | 5 |

Số ca test: `java-core` **312 ca, 0 lỗi, 0 bỏ qua** (đo 15/11/2026, chạy `mvn -f java-core/pom.xml
test` trên bản develop đã merge). `ai-service` — **cần đo lại trên Linux** trước khi điền, vì bộ
test tích hợp không chạy được trên Windows.

#### 4.3.2 Bảng kịch bản kiểm thử

Giữ đúng định dạng bảng của bản cũ (STT · Chức năng · Dữ liệu đầu vào · Kết quả mong muốn · Trạng
thái), nhóm theo 6 mảng ở mục 4.2.

> **Lưu ý trung thực:** bảng cũ ghi "Pass" cho mọi dòng. Với dự án này, CI đang đỏ ở 3 bước. Hoặc
> sửa cho xanh trước khi nộp, hoặc ghi đúng trạng thái và giải thích ở mục Hạn chế. Không ghi
> "Pass" cho thứ chưa chạy được.

#### 4.3.3 Đánh giá chất lượng mô hình AI

Đây là mục mà hội đồng sẽ hỏi kỹ nhất. Số đã đo, lấy từ `docs/report/bao-cao-uc022-router.md`:

| Chỉ số | Giá trị |
|---|---|
| Macro-F1 trên 200 câu người thật | **0,712** |
| Khoảng tin cậy 95% (bootstrap B = 1.000) | [0,6606 ; 0,7747] |
| Accuracy | 0,725 |
| p95 một câu trên CPU 2 luồng (INT8) | **72,4 ms** |
| Tỉ lệ bỏ phiếu trắng (conf < 0,65) | 39,5% |

Phân tích theo tầng: tầng 1 (luật) 72 câu đúng 79%; tầng 2 với conf ≥ 0,65 là 49 câu đúng 92%.

Ảnh kèm: `router_branch_c_confusion_matrix.png` (ma trận nhầm lẫn),
`uc025-ngay10-duong-cong-nguong.png` (chọn ngưỡng), `eval-ngay13-truy-hoi.png`,
`eval-ngay13-tu-choi.png`, `eval-ngay13-do-tre.png`.

**Phải ghi rõ:** đồng thuận gán nhãn (Cohen's Kappa) **chưa đo**. Phiếu gán nhãn mù đã có ở
`data/annotations/`, cần người thứ hai điền xong mới tính được.

---

## 2. CHƯƠNG 5 — KẾT LUẬN

### 5.1 Kết quả đạt được

Ba nhóm, mỗi nhóm 3–4 gạch đầu dòng, **mỗi gạch kèm một bằng chứng kiểm chứng được**.

**Kiến trúc và hệ thống nền**
- Kiến trúc nhiều doanh nghiệp dùng chung với cách ly ở tầng cơ sở dữ liệu (RLS), 32 bảng, có job
  CI riêng chứng minh cách ly.
- Ranh giới AI ↔ CRM được giữ bằng kiểm tra tự động, không chỉ bằng quy ước (ADR-0002, luật 5).
- 24 quyết định kiến trúc được ghi thành ADR có đánh số, nêu cả phương án đã loại và lý do loại.

**Giao diện**
- Dashboard nhân viên và khung chat nhúng, hai chế độ sáng–tối.
- Khung chat hoạt động trên website bên thứ ba, có kiểm soát tên miền.

**Trí tuệ nhân tạo**
- Router 3 tầng đạt Macro-F1 0,712 trên tập người thật, p95 72,4 ms trên CPU.
- Cơ chế bỏ phiếu trắng: không chắc thì hỏi lại thay vì đoán bừa.
- Hỏi đáp tài liệu bằng tìm kiếm lai (toàn văn + vector, hợp nhất RRF, xếp lại bằng reranker).
- Gom cụm chủ đề hội thoại để biết khách hay hỏi gì.

### 5.2 Hạn chế của đồ án

Viết thật. Hội đồng đánh giá cao phần này hơn là phần khoe.

1. **Chất lượng router còn khiêm tốn.** Macro-F1 0,712, và 39,5% số câu phải hỏi lại. Nguyên nhân:
   tập huấn luyện sinh bằng khuôn mẫu, không phải hội thoại thật.
2. **Đồng thuận gán nhãn chưa đo** — nên chưa biết trần chất lượng của tập test là bao nhiêu.
3. **Cổng chặn CI đang đỏ.** Nêu đúng 3 bước đỏ và nguyên nhân từng bước.
4. **Gom cụm chủ đề chưa có đủ hội thoại thật** để cho ra cụm có ý nghĩa thuyết phục.
5. **Chưa triển khai lên máy chủ thật** — mới chạy bằng Docker Compose trên máy cá nhân.
6. **Chưa đo tải.** Có thư mục `loadtest/` nhưng chưa có số.

### 5.3 Hướng phát triển

1. Thay tập huấn luyện khuôn mẫu bằng hội thoại thật đã gán nhãn → kỳ vọng kéo tỉ lệ hỏi lại xuống.
2. Đo Cohen's Kappa, công bố cùng kết quả.
3. Đưa lên máy chủ thật, bật Prometheus + Grafana, đo p95 dưới tải.
4. Mở rộng kênh: Zalo OA, Facebook Messenger (hiện mới có widget web).
5. Cá nhân hoá câu trả lời theo lịch sử mua hàng của khách trong CRM.

---

## 3. Việc cần làm, theo thứ tự

| # | Việc | Ghi chú |
|---|---|---|
| 1 | ~~Vẽ 6 sơ đồ~~ **XONG 21/11** | Nguồn: `docs/plan/sinh-so-do-chuong-4.py`. Sửa rồi chạy lại là ra ảnh mới |
| 2 | Chụp 3 ảnh còn thiếu | Grafana, Eureka, màn hình nạp tài liệu |
| 3 | Đo lại số ca test `ai-service` trên Linux | Windows không chạy được bộ tích hợp |
| 4 | Viết nội dung 4.1 → 4.3 | |
| 5 | Viết nội dung 5.1 → 5.3 | |
| 6 | Chèn vào `.docx`, đánh lại số Figure | Bản cũ dừng ở Figure 30 |

### Hạn chế về công cụ trên máy hiện tại

Máy **chưa có** LibreOffice, pandoc, Graphviz, mermaid-cli. Hệ quả:

- Sửa `.docx` được (giải nén → sửa `word/document.xml` → nén lại), nhưng **không mở ra xem lại
  được** để kiểm tra trước khi giao. Phải mở bằng Word để tự kiểm.
- Vẽ sơ đồ: dùng `matplotlib` (đã có) hoặc dựng Mermaid trong trình duyệt bằng Playwright rồi chụp.

---

## 4. Chín sơ đồ đã vẽ xong (21/11/2026)

Phong cách: **sơ đồ kiến trúc kiểu đám mây** — huy hiệu vuông bo góc tô màu, biểu tượng trắng,
tên nằm dưới; nhóm bọc trong vùng nền nhạt có thẻ nhãn.

| Tệp trong `docs/report/` | Dùng ở mục | Nội dung |
|---|---|---|
| `sodo1-trien-khai.png` | 4.1.1 | 18 container trên 2 tệp Compose |
| `sodo2-cach-ly-tenant.png` | 4.1.2 | Cách ly dữ liệu bằng RLS |
| `sodo3-luot-chat.png` | 4.1.3 | Tuần tự một lượt chat |
| `sodo4-router-3-tang.png` | 4.1.4 | Bộ phân loại ý định ba tầng |
| `sodo5-tim-kiem-lai.png` | 4.1.5 | Tìm kiếm lai RRF |
| `sodo6-ci-cd.png` | 4.1.6 | Hai workflow, bốn cổng chặn |
| `sodo7-lop-du-lieu-ai.png` | **4.1.7 (mới)** | Mô hình dữ liệu làn AI — 10 bảng |
| `sodo8-lop-du-lieu-nen-tang.png` | **4.1.7 (mới)** | Nền tảng và số liệu — 14 bảng |
| `sodo9-lop-du-lieu-nghiep-vu.png` | **4.1.7 (mới)** | Liên hệ, hội thoại, bán hàng — 16 bảng |

Bộ sinh, bảng màu và luật đường nối: `docs/plan/sodo/`. Biểu tượng: Tabler Icons (MIT).

### Thêm một tiểu mục cho chương 4

Ba hình mô hình dữ liệu cần một tiểu mục riêng, đặt sau 4.1.6:

**4.1.7 Mô hình dữ liệu.** Toàn hệ thống **40 bảng, 529 cột**, chia hai làn theo quyền sở hữu:
java-core giữ 30 bảng (390 cột), ai-service giữ 10 bảng (139 cột). Ba hình tách theo đúng ranh
giới đó. Điểm phải nhấn: bốn chỗ hai làn tham chiếu nhau mà **cố tình không có khoá ngoại**,
vì vai trò `ai_app` không được cấp cả quyền `USAGE` trên schema `engagement` (ADR-0002).

### ⚠ `docs/erd-mermaid.md` đã lỗi thời

Tệp đó ghi 33 bảng, sinh từ 24 migration. Thực tế đếm trong migration là **40 bảng** — thiếu
`handoff_events`, `user_presence`, `deal_stage_history`, `topic_conversations`,
`topic_cluster_runs`, `topic_clusters`, `topic_cluster_assignments`.

**Mọi số trong ba hình 4.7–4.9 đếm trực tiếp từ tệp `.sql`, không lấy từ tệp ERD.**
Nên sinh lại `erd-mermaid.md` trước khi nộp, hoặc ghi rõ trong báo cáo rằng nó là bản chụp cũ.

### Ba điều cần nhớ khi viết phần chữ

1. **Số đo không nằm trong hình.** Macro-F1, recall@5, p95 viết ở phần chữ mục 4.1.4 và 4.3.3.
2. **Vài chi tiết có thật đã lược khỏi hình** để đường nối không cắt nhau: sơ đồ 3 bỏ `gateway`,
   sơ đồ 5 bỏ ô "ngữ cảnh vào mô hình ngôn ngữ", sơ đồ 6 bỏ ô "Cổng 2 — ảnh dưới 400 MB".
   Cả ba đã ghi bằng chữ trong phụ đề của chính hình đó.
3. **Mỗi hình có sẵn phụ đề** ngay dưới tiêu đề — khi chèn vào Word phải giữ lại.
