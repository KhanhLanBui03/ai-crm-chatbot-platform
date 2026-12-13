# Bản trình bày trước hội đồng — Nền tảng Chatbot AI CRM (Module AI)

> Tài liệu để **đọc/trình bày trước hội đồng**: đi từ đăng nhập → giới thiệu sơ qua từng màn hình →
> trình bày chi tiết **luồng chính** → nói trung thực về số liệu và giới hạn.
> Phần in nghiêng _(Nói thêm nếu được hỏi)_ là dự phòng khi hội đồng hỏi sâu.

---

## Phần mở đầu — Giới thiệu đề tài

### Tên đề tài

**Xây dựng nền tảng Chatbot AI tích hợp CRM cho doanh nghiệp** — gồm **hai phần chính**:

1. **CRM** — hệ thống quản lý khách hàng.
2. **Chatbot AI** — trợ lý tự động trả lời khách, gắn thẳng vào CRM.

> _(Một câu để mở đầu buổi: "Đề tài của em có hai phần gắn với nhau: một là **CRM** để doanh nghiệp quản lý
> khách hàng, hai là **chatbot AI** để tự động trò chuyện với khách và đẩy thông tin về CRM. Em xin giải thích
> từng phần ạ.")_

### 1. CRM là gì?

**CRM** (Customer Relationship Management) nghĩa là **Quản lý quan hệ khách hàng**.

Nói đơn giản, CRM giống như **một cuốn sổ thông minh ghi lại mọi thứ về khách hàng** ở một chỗ:
ai đã nhắn tin hỏi gì, quan tâm sản phẩm nào, đã mua chưa, đang ở bước nào, nhân viên nào đang phụ trách.

> **Ví dụ đời thường:** một cửa hàng điện máy mỗi ngày có hàng chục người nhắn hỏi. Nếu ghi tay hoặc để rải rác
> trên Zalo, Facebook, điện thoại thì **dễ quên, dễ bỏ sót khách**, người này tưởng người kia đã chăm sóc rồi.
> CRM gom tất cả về một màn hình: nhìn vào là biết khách nào cần gọi lại, khách nào sắp chốt đơn, ai đang chờ trả lời.

Trong đồ án, phần CRM gồm: **hộp thư hợp nhất, hồ sơ khách hàng, cơ hội bán hàng (lead), phễu bán hàng,
đơn hàng, hỗ trợ sau bán, và các báo cáo phân tích.**

### 2. Chatbot hỗ trợ CRM vào việc gì?

Chatbot AI là phần **đứng ở tuyến đầu, nói chuyện trực tiếp với khách** trên website. Nó hỗ trợ CRM ở **3 việc chính**:

1. **Trả lời khách tự động 24/7.** Khách hỏi lúc nửa đêm, ngoài giờ làm, bot vẫn trả lời ngay — dựa trên
   **tài liệu thật** của doanh nghiệp và **có trích dẫn nguồn**, không bịa. _(Nhân viên đỡ phải trả lời đi trả lời
   lại những câu giống nhau.)_
2. **Tự thu thập khách tiềm năng và đẩy vào CRM.** Khi khách để lại tên, số điện thoại, nhu cầu, bot **tự tạo
   thành một "cơ hội tiềm năng" (lead)** trong CRM. _(Doanh nghiệp không mất khách chỉ vì trả lời chậm.)_
3. **Lọc việc giữa máy và người.** Câu dễ thì bot lo; câu khó hoặc khách muốn gặp người thật thì bot **chuyển giao**
   cho nhân viên qua hộp thư. _(Nhân viên chỉ tập trung vào phần thật sự cần con người.)_

> **Nói gọn:** chatbot là **cánh tay nối dài của CRM ra phía khách hàng** — nó vừa phục vụ khách, vừa **nuôi dữ liệu**
> cho CRM, còn CRM giúp nhân viên **theo dõi và chốt** những khách mà chatbot mang về.

### 3. Mục đích của đề tài

- Giúp **doanh nghiệp vừa và nhỏ** có ngay một **trợ lý AI + hệ thống quản lý khách hàng** mà **không cần đội ngũ lớn**.
- Chatbot trả lời **có căn cứ, có trích dẫn** từ tài liệu riêng của doanh nghiệp (chống trả lời bừa).
- **Tiết kiệm chi phí AI:** xử lý thông minh theo thứ tự **Rule → Máy học → Mô hình ngôn ngữ**, chỉ gọi mô hình
  ngôn ngữ (tính tiền) khi thật cần.
- Chỉ cần **một đoạn mã nhúng** là gắn chatbot lên bất kỳ website nào.

### 4. Ý nghĩa của đề tài

- **Về thực tiễn:** doanh nghiệp Việt Nam vừa và nhỏ thường **thiếu người trực chăm sóc khách hàng**, nhất là ngoài
  giờ. Nền tảng giúp **không bỏ lỡ khách**, phục vụ liên tục, và **không để sót cơ hội bán hàng**.
- **Về kỹ thuật:** đề tài áp dụng những kỹ thuật AI hiện đại một cách **có kỷ luật chi phí** — RAG có trích dẫn để
  chống "chém gió", phân tầng Rule→ML→LLM để cân bằng chất lượng và tiền, và **cách ly dữ liệu nhiều doanh nghiệp**
  dùng chung một hệ thống mà không lẫn vào nhau.

---

## 0. Một câu định vị đồ án

> "Nền tảng giúp một doanh nghiệp **nhúng chatbot AI lên website chỉ bằng một đoạn mã**. Chatbot trả lời
> **có căn cứ từ tài liệu riêng của doanh nghiệp** (kèm trích dẫn), **tự biết khi nào chuyển cho nhân viên**,
> và đi kèm một **CRM** để quản lý hội thoại, khách hàng và số liệu. Phần em phụ trách là **Module AI**."

**Kiến trúc hai tầng:**
- **`java-core` (CRM, Spring Boot):** đăng nhập, khách hàng, bán hàng, hộp thư, thanh toán…
- **`ai-service` (FastAPI):** xử lý hỏi–đáp, tìm kiếm tri thức, định tuyến ý định.
- Hai tầng **chỉ nói chuyện qua REST và Kafka** — AI không ghi thẳng vào cơ sở dữ liệu CRM (lý do bảo mật).

**Triết lý xử lý — điểm cốt lõi cần nhấn:** `Rule → ML → LLM`

| Tầng | Làm gì | Chi phí / độ trễ |
|---|---|---|
| **Rule** | Chuẩn hoá, lọc, danh sách cho phép | ~0 ms, 0 đồng |
| **ML** | Định tuyến ý định, chấm điểm | ~ vài ms, 0 đồng (chạy CPU) |
| **LLM** | Sinh câu trả lời, trích xuất | ~2.500 ms, **tính tiền** |

> _Mục tiêu đặt ra: **≥ 55% lượt KHÔNG cần gọi LLM** — việc gì rule/ML làm được thì không gọi mô hình ngôn ngữ, để tiết kiệm chi phí và giảm độ trễ._

---

## 1. Đăng nhập & phân quyền (bắt đầu demo)

**Màn Đăng nhập** (`/dang-nhap`): nhập email + mật khẩu → hệ thống trả về **JWT**. Trong token có `tenant_id`
(mã doanh nghiệp).

> **Điểm an toàn cần nói:** `tenant_id` **luôn lấy từ token đã xác thực**, không bao giờ lấy từ dữ liệu người
> dùng gửi lên. Nhờ vậy mỗi doanh nghiệp chỉ thấy dữ liệu của mình — **không rò rỉ chéo giữa các doanh nghiệp**.

Hệ thống có **hai cổng** tách biệt theo vai trò:
- **Cổng Doanh nghiệp** (`AppShell`): dành cho nhân viên doanh nghiệp.
- **Cổng Quản trị Nền tảng** (`AdminShell`, `/admin/**`): dành cho chủ nền tảng (vai trò `PLATFORM_ADMIN`),
  quản lý toàn bộ doanh nghiệp, gói dịch vụ, giao dịch. Tài khoản admin **không vào được** cổng doanh nghiệp và ngược lại.

---

## 2. Giới thiệu sơ qua từng màn hình

> Khi demo, lướt nhanh menu bên trái, giới thiệu ngắn mỗi nhóm — **không bấm sâu từng cái**, chỉ nói "chỗ này để làm gì".

### 2.1 Cổng Doanh nghiệp

| Nhóm | Màn hình | Để làm gì |
|---|---|---|
| **Hộp thư** | Hộp thư hợp nhất | Nơi nhân viên đọc & trả lời mọi hội thoại khách (web, chuyển giao từ bot) |
| **Tổng quan** | Bảng số tổng quan | Chỉ số nhanh về hội thoại, khách, bán hàng |
| **Khách hàng** | Danh sách + chi tiết | Hồ sơ khách hàng, lịch sử tương tác |
| **Bán hàng** | Cơ hội tiềm năng (lead) | Khách tiềm năng + **điểm ưu tiên** |
| | Phễu bán hàng | Các thương vụ theo giai đoạn (kéo–thả) |
| | Đơn hàng | Đơn đã chốt, in phiếu |
| | Hỗ trợ (phiếu CSKH) | Yêu cầu hỗ trợ sau bán |
| | Sản phẩm (danh mục + bảng giá) | Nguồn giá **realtime** cho chatbot |
| | Hoạt động | Nhật ký công việc với khách |
| **Tri thức** | Tài liệu | Tải lên tài liệu doanh nghiệp (nguồn để bot trả lời) |
| | Tìm thử | Thử tìm kiếm trong kho tri thức |
| | Tiến độ nạp | Theo dõi quá trình cắt đoạn + tạo vector |
| | Khoảng trống tri thức | Câu khách hỏi mà tài liệu chưa có → gợi ý bổ sung |
| **Tác tử AI** | Lượt xử lý | Từng lượt bot xử lý: đi nhánh nào, có gọi LLM không |
| | Gọi công cụ / Công cụ / MCP | _Khung cho mở rộng sau (gọi công cụ ngoài) — xem mục Giới hạn_ |
| **Kiểm toán** | Nhật ký, Cảnh báo an toàn, Yêu cầu xoá dữ liệu | Tuân thủ Nghị định 13/2023/NĐ-CP về dữ liệu cá nhân |
| **Phân tích** | Hội thoại | Tỉ lệ bot/người, số lượt |
| | Phễu | Phân tích chuyển đổi bán hàng |
| | Chủ đề | Tự gom câu hỏi khách thành chủ đề |
| | Hiệu quả AI | **Tỉ lệ không gọi LLM**, độ trễ, chất lượng |
| **Cài đặt** | Doanh nghiệp, Người dùng, Phân quyền | Hồ sơ & nhân sự |
| | Thuê bao, Hạn mức, Mức sử dụng | Gói dịch vụ & giới hạn dùng |
| | Kênh, **Widget** | Cấu hình chatbot + **lấy mã nhúng** vào website |
| | Bảo mật | Phiên, đổi mật khẩu |

### 2.2 Cổng Quản trị Nền tảng _(nói ngắn, hoặc bỏ nếu thiếu thời gian)_

| Màn hình | Để làm gì |
|---|---|
| Tổng quan / Phân tích | Số liệu toàn nền tảng (nhiều doanh nghiệp) |
| Doanh nghiệp | Danh sách & quản lý các doanh nghiệp đang dùng |
| Gói dịch vụ / Giao dịch | Gói bán, lịch sử thanh toán |
| Tài nguyên AI | Mức tiêu thụ AI theo doanh nghiệp |
| Bảo mật | Cấu hình an toàn cấp nền tảng |

---

## 3. LUỒNG CHÍNH — trình bày chi tiết (phần quan trọng nhất)

> Đây là phần hội đồng đánh giá nặng nhất. Trình bày theo **một câu chuyện đi trọn**: khách hỏi → bot trả lời
> có căn cứ → bot biết chuyển người → nhân viên xử lý → số liệu ghi lại.

### Bước 1 — Khách hỏi trên website, bot trả lời **có trích dẫn**

Khách vào website doanh nghiệp (`https://aws.crmai.id.vn/widget-demo.html`), mở khung chat, hỏi:
**"Máy lọc nước bảo hành bao lâu?"**

Bên trong, một lượt chạy qua **Rule → ML → LLM**:

1. **Rule:** chuẩn hoá câu, lọc nội dung bẩn.
2. **ML — định tuyến ý định:** mô hình ONNX (chạy CPU) phân câu hỏi vào **1 trong 7 nhánh ý định**.
   Câu này rơi vào nhánh **hỏi–đáp tri thức**.
3. **RAG — tìm kiếm có căn cứ:**
   - **Embed** câu hỏi thành vector (BGE-M3, 1024 chiều).
   - **Tìm lai (hybrid):** kết hợp tìm theo nghĩa + theo từ khoá trong **một câu SQL**, hợp nhất bằng RRF.
   - **Rerank** để chọn đoạn tài liệu khớp nhất.
   - **Mọi truy vấn đều lọc theo `tenant_id`** ngay trong câu lệnh → không lẫn tài liệu doanh nghiệp khác.
4. **LLM:** gửi đoạn tài liệu + câu hỏi cho Gemini → sinh câu trả lời **kèm trích dẫn `[1]`**.

> **Nhấn mạnh:** trích dẫn `[1]` là bằng chứng câu trả lời **lấy từ tài liệu nào**, chống "chém gió".
> _(Nói thêm nếu được hỏi: nếu không tìm được đoạn tài liệu đủ tin cậy, bot **từ chối trả lời** thay vì bịa.)_

### Bước 2 — Câu hỏi giá: dữ liệu **realtime** từ CRM

Khách hỏi giá sản phẩm → hệ thống nhận diện ý định "hỏi giá" và **bơm dữ liệu bảng giá** (từ danh mục sản phẩm
của doanh nghiệp) vào câu trả lời. Doanh nghiệp đổi giá thì bot trả lời theo giá mới — **không phụ thuộc tài liệu tĩnh**.

### Bước 3 — Bot **tự chuyển giao** cho người thật

Khách gõ "muốn gặp nhân viên tư vấn". Router phân vào **nhánh chuyển giao**. Hệ thống:
- Đổi trạng thái hội thoại sang **"chờ nhân viên"**.
- Đẩy hội thoại vào **hộp thư** của doanh nghiệp.

> **Điểm đáng nói:** AI **biết điểm dừng của mình** — không cố trả lời câu ngoài khả năng mà bàn giao cho người.

### Bước 4 — Nhân viên trả lời trong hộp thư

Nhân viên (cổng doanh nghiệp) mở **Hộp thư** → thấy hội thoại vừa chuyển → panel bên phải hiện **ngữ cảnh**
(thông tin khách, lịch sử) → gõ trả lời → tin hiện lại ở phía khách **theo thời gian thực** (WebSocket).

> _(Nói thêm nếu được hỏi: hộp thư cập nhật realtime qua WebSocket; URL WebSocket **không mang token** để tránh
> lộ token vào access log. Phần chuông báo tin mới còn đang hoàn thiện — xem mục Giới hạn.)_

### Bước 5 — Khách thành **cơ hội tiềm năng (lead)** + chấm điểm

Thông tin khách để lại → tạo **lead** ở **Bán hàng → Cơ hội tiềm năng**. Mỗi lead có **điểm** để nhân viên biết
ai nên ưu tiên gọi trước.

> ⚠️ **PHẢI NÓI ĐÚNG:** điểm lead tính bằng **bộ quy tắc có trọng số** (ví dụ có số điện thoại +X điểm, hỏi giá +Y điểm),
> **KHÔNG phải mô hình học máy huấn luyện**. Phần **học máy thật** của đồ án là **bộ định tuyến ý định** ở Bước 1.
> Nếu hội đồng hỏi "ML ở đâu", câu trả lời là: **router ý định ONNX**, không phải chấm điểm lead.

### Bước 6 — Số liệu được ghi lại (Phân tích)

Mọi lượt xử lý ghi vào telemetry → lên các màn **Phân tích**: tỉ lệ bot/người, **tỉ lệ không gọi LLM**, chủ đề khách hay hỏi.

---

## 4. Số liệu — nói **trung thực** (rất quan trọng)

> Nguyên tắc: **cái gì đo rồi thì nói số thật; cái gì chưa đo thì nói "chưa đo"** — tuyệt đối không bịa.

### 4.1 Đã đo thật (có trong `reports/eval/`)

| Hạng mục | Số đo thật | Nguồn |
|---|---|---|
| **ML router — độ chính xác** | macro-F1 **0,68** trên tập test đóng băng | `router_branches_comparison_report.json` (nhánh C đã ship) |
| **ML router — độ trễ** | p95 **~0,5 ms** (embed + phân loại) | như trên |
| **Dịch vụ phân loại (CPU, Docker)** | p95 **5,25 ms** (ngân sách 60 ms) → **đạt** | `remote_classify_latency.json` |
| **Nhánh B (XLM-R) bị loại** | p95 **72 ms** > ngân sách 60 ms → chọn nhánh C nhẹ hơn | so sánh §5.9 |
| **Cổng parity ONNX** | sai số INT8 vs sklearn ~3e-7, nhãn khớp 100% → **PASSED** | cùng báo cáo |

> _(Câu nói gọn: "Em đã so hai hướng mô hình. Hướng nặng XLM-R chính xác hơn chút nhưng chậm vượt ngân sách
> độ trễ, nên em chọn hướng nhẹ chạy dưới 1 mili-giây, chấp nhận độ chính xác 0,68 — đánh đổi có chủ đích, có số liệu.")_

### 4.2 Bảy chỉ số nghiệm thu — trạng thái thật

| Chỉ số | Ngưỡng | Trạng thái hiện tại |
|---|---|---|
| p95 `/v1/ai/chat` | < 4.000 ms, không tăng dần | **Chưa đo dưới tải** (bài load test đã hoãn) |
| Tổng p95 suy luận CPU | < 480 ms | Đo cục bộ **đạt**; chưa đo chính thức dưới tải |
| Tỉ lệ không gọi LLM | ≥ 55% | Có cơ chế đường nhanh; **con số cuối lấy ở eval gần nhất**, chưa chốt dưới tải thật |
| recall@5 trên golden set | ≥ 0,85 | Đo trên golden set 84 cặp ở eval N13/N15 — **xem `reports/eval`** cho số mới nhất |
| Độ phủ trích dẫn | ≥ 0,80 | Cơ chế trích dẫn đã chạy; số đo lấy ở eval |
| Rò rỉ dữ liệu giữa doanh nghiệp | 0 | Kiểm cách ly tenant **xanh** |
| Image `ai-service` sạch ML runtime | grep rỗng | **grep rỗng (đạt)** nhưng **dung lượng 776 MB > 400 MB** → cổng dung lượng còn đỏ |

> **Cách nói khi bị hỏi về chỗ "chưa đo":** "Hạn thật của đồ án là 31/12/2026. Mốc nội bộ 11/10 em ưu tiên
> làm xong **luồng chạy trọn và chạy thật trên cloud**; các bài **đo dưới tải và tối ưu dung lượng image**
> em để lại giai đoạn sau, có kế hoạch rõ. Em không điền số giả cho những bài chưa chạy."

---

## 5. Giới hạn hiện tại & hướng mở rộng (chủ động nói, đừng để hội đồng "bắt")

- **Nhóm công cụ MCP (UC021/024/028):** phần "gọi công cụ ngoài" đã **chuyển sang mở rộng sau đồ án**.
  Nhánh ý định "gọi công cụ" **vẫn còn** trong bộ phân loại 7 nhánh, nhưng hiện **định tuyến sang chuyển giao**
  — để telemetry không bị lệch. Màn "Tác tử AI → Công cụ/MCP" là **khung sẵn cho phần mở rộng**.
- **Chuông báo tin nhắn mới** trong hộp thư: tin vẫn vào đúng hộp thư realtime, nhưng **popup/chuông báo chưa làm xong**.
- **Đo hiệu năng dưới tải + giảm dung lượng image** (< 400 MB): để giai đoạn sau.
- **Chấm điểm lead:** hiện là **quy tắc trọng số**; có thể nâng lên mô hình học máy khi gom đủ dữ liệu kết quả bán hàng thật.

---

## 6. Câu chốt

> "Đóng góp chính của Module AI là một luồng hỏi–đáp **có căn cứ, có trích dẫn, biết chuyển giao**, chạy theo
> thứ tự **Rule → Máy học → Mô hình ngôn ngữ** để cân bằng chất lượng và chi phí. Hệ thống đã **chạy thật
> đầu–cuối trên môi trường cloud**. Những phần đo tải và tối ưu còn lại, em trình bày rõ trạng thái và kế hoạch,
> không báo cáo số liệu chưa đo. Em xin cảm ơn hội đồng."

---

### Phụ lục — câu hỏi hội đồng hay hỏi & cách trả lời

| Hội đồng hỏi | Trả lời gọn |
|---|---|
| "ML nằm ở đâu?" | Bộ **định tuyến ý định** (ONNX, chạy CPU, macro-F1 0,68). Chấm điểm lead là **quy tắc**, không phải ML. |
| "Chống bịa (hallucination) thế nào?" | Trả lời **chỉ dựa trên đoạn tài liệu tìm được**, kèm **trích dẫn**; không đủ tin cậy thì **từ chối**, không bịa. |
| "Nhiều doanh nghiệp dùng chung, có lẫn dữ liệu không?" | **Không.** `tenant_id` lấy từ token; mọi truy vấn (kể cả vector) **lọc theo tenant** ngay trong câu lệnh. |
| "Sao không dùng mô hình to hơn cho router?" | Đã thử (XLM-R) nhưng **p95 72 ms vượt ngân sách 60 ms**; chọn bản nhẹ **< 1 ms**, đánh đổi có số liệu. |
| "Tại sao vài chỉ số chưa đo?" | Ưu tiên luồng chạy trọn + chạy thật cloud trước; đo tải để giai đoạn sau; **không điền số giả**. |
| "AI có tự sửa cơ sở dữ liệu CRM không?" | **Không.** AI chỉ **đọc qua REST** hoặc **phát sự kiện Kafka**; không ghi thẳng DB — vì lý do bảo mật/RLS. |
