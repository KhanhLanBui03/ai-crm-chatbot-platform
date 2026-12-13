# Kịch bản quay video demo — Luồng chính Module AI CRM

> **Cách dùng:** Vừa quay vừa đọc theo. Cột **"Đọc / Nói"** là lời thuyết minh đọc vào mic.
> Cột **"Thao tác"** là việc bấm trên màn hình. Phần _(Giải thích)_ in nghiêng là để **bạn hiểu**
> đang chạy gì — **không đọc vào video**, trừ khi muốn nói thêm cho hội đồng.
>
> **Thời lượng gợi ý:** 7–9 phút. Nếu cần ngắn, bỏ các mục đánh dấu _(tuỳ chọn)_.

## Chuẩn bị trước khi bấm quay

| # | Việc | Ghi chú |
|---|---|---|
| 1 | Mở sẵn 2 tab trình duyệt | Tab A = web khách, Tab B = dashboard nhân viên |
| 2 | **Tab A:** `https://aws.crmai.id.vn/widget-demo.html` | Trang web mẫu "Siêu Thị Điện Máy Ngân Hà" có nhúng chatbot |
| 3 | **Tab B:** `https://aws.crmai.id.vn/dang-nhap` | Chưa đăng nhập, để trống ở màn đăng nhập |
| 4 | Thu nhỏ 2 cửa sổ cạnh nhau, hoặc chuyển tab mượt | Để quay cảnh "khách hỏi → nhân viên thấy" |
| 5 | Phóng to trình duyệt 110–125% | Chữ to, video rõ |
| 6 | Tắt thông báo, email, chat cá nhân | Tránh lộ thông tin riêng |

> ⚠️ **Lưu ý trung thực:** chatbot trả lời bằng mô hình thật (có tính phí Gemini), nên **chờ ~3–5 giây**
> cho mỗi câu là bình thường. Đừng cắt cảnh chờ thành "tức thì" — cứ để tự nhiên.

---

## PHẦN 0 — Mở đầu: giới thiệu đề tài (30–45 giây)

> Đọc đoạn này trên nền một slide tên đề tài, hoặc trên màn hình trang web Ngân Hà trước khi mở chat.

| Đọc / Nói |
|---|
| "Xin chào thầy cô. Em xin trình bày đồ án: **nền tảng Chatbot AI tích hợp CRM cho doanh nghiệp**." |
| "Đề tài gồm **hai phần gắn với nhau**. Thứ nhất là **CRM** — tức hệ thống **quản lý quan hệ khách hàng**, giống một cuốn sổ thông minh ghi lại mọi khách: ai hỏi gì, quan tâm sản phẩm nào, đang ở bước nào, ai phụ trách — để doanh nghiệp **không bỏ sót khách**." |
| "Thứ hai là **chatbot AI** đứng ở tuyến đầu nói chuyện với khách trên website. Nó **trả lời tự động 24/7 dựa trên tài liệu thật của doanh nghiệp**, **tự thu thập khách tiềm năng đưa vào CRM**, và khi gặp câu khó thì **chuyển cho nhân viên**." |
| "Nói ngắn gọn, chatbot là **cánh tay nối dài của CRM ra phía khách hàng**: vừa phục vụ khách, vừa nuôi dữ liệu cho CRM. Mục tiêu là giúp doanh nghiệp vừa và nhỏ **không cần đội ngũ lớn** vẫn chăm sóc khách tốt và tiết kiệm chi phí AI. Sau đây em xin demo luồng chính ạ." |

_(Giải thích: đây là phần "đề tài, mục đích, ý nghĩa" cô đọng. Nếu quay bản dài hơn, nói thêm ý **Rule → Máy học → Mô hình ngôn ngữ** để tiết kiệm chi phí — xem bản báo cáo hội đồng.)_

---

## PHẦN 1 — Khách hàng chat trên website (2–3 phút)

### Bước 1.1 — Mở website và chatbot

| Thao tác | Đọc / Nói |
|---|---|
| Ở **Tab A**, cuộn trang web Ngân Hà một chút rồi bấm vào **bong bóng chat** góc phải dưới | "Đây là website của một doanh nghiệp bán điện máy. Góc phải có một khung chat — đây chính là chatbot AI mà nền tảng của em nhúng vào bằng một đoạn mã, giống như nhúng Facebook Messenger." |

_(Giải thích: trang này nhúng `widget.js`. Khi mở, widget gọi API tạo phiên `/api/v1/widget/session`,
server trả về một token phiên gắn với doanh nghiệp Ngân Hà.)_

### Bước 1.2 — Hỏi câu có trong tài liệu (trả lời + trích dẫn)

| Thao tác | Đọc / Nói |
|---|---|
| Gõ: **"Máy lọc nước bảo hành bao lâu?"** rồi Enter | "Em thử hỏi một câu về chính sách bảo hành." |
| Chờ bot trả lời (~3–5s) | "Bot trả lời dựa trên tài liệu thật của doanh nghiệp, và quan trọng là có **số trích dẫn [1]** ở cuối câu — tức là câu trả lời này lấy từ tài liệu nào, không phải bịa." |

_(Giải thích — đây là trái tim của đồ án, luồng **Rule → ML → LLM**:_
1. _**Rule**: chuẩn hoá câu hỏi, lọc bẩn — thuần Python, ~0ms._
2. _**ML**: bộ định tuyến ý định (router ONNX) phân câu này vào nhánh "hỏi–đáp tri thức"._
3. _**Tìm kiếm (RAG)**: embed câu hỏi → tìm đoạn tài liệu gần nghĩa nhất → rerank._
4. _**LLM**: gửi đoạn tài liệu + câu hỏi cho Gemini sinh câu trả lời, kèm trích dẫn._
_Trích dẫn [1] chính là bằng chứng "có căn cứ, chống bịa".)_

### Bước 1.3 — Hỏi giá sản phẩm (giá lấy realtime) _(tuỳ chọn)_

| Thao tác | Đọc / Nói |
|---|---|
| Gõ: **"Tủ lạnh Samsung Inverter giá bao nhiêu?"** | "Em hỏi tiếp về giá." |
| Chờ bot trả lời | "Giá này không nằm trong tài liệu tĩnh, mà bot lấy từ **bảng giá sản phẩm** của doanh nghiệp theo thời gian thực. Doanh nghiệp đổi giá trong hệ thống thì bot trả lời theo giá mới ngay." |

_(Giải thích: câu hỏi giá được nhận diện và bơm dữ liệu bảng giá từ CRM vào câu trả lời — không đi qua tài liệu.)_

### Bước 1.4 — Khách muốn gặp người thật (chuyển giao)

| Thao tác | Đọc / Nói |
|---|---|
| Gõ: **"Tôi muốn gặp nhân viên tư vấn trực tiếp"** | "Giờ em đóng vai khách muốn nói chuyện với người thật." |
| Chờ bot phản hồi | "Bot nhận ra ý định 'muốn gặp người', nên nó **không cố trả lời nữa** mà chuyển cuộc trò chuyện sang cho nhân viên. Đây là cơ chế **chuyển giao** — AI biết điểm dừng của mình." |

_(Giải thích: router phân câu này vào nhánh "chuyển giao". Hệ thống đổi trạng thái hội thoại sang
"chờ nhân viên" và đẩy vào hộp thư của doanh nghiệp.)_

### Bước 1.5 — Khách để lại thông tin liên hệ _(tuỳ chọn)_

| Thao tác | Đọc / Nói |
|---|---|
| Gõ tên + số điện thoại, ví dụ: **"Tên tôi là Lan, số 0909xxxxxx"** | "Khách để lại thông tin liên hệ ngay trong khung chat." |

_(Giải thích: thông tin này sẽ tạo thành một **cơ hội tiềm năng (lead)** bên dashboard — xem Phần 3.)_

---

## PHẦN 2 — Nhân viên trả lời trong dashboard (2 phút)

### Bước 2.1 — Đăng nhập

| Thao tác | Đọc / Nói |
|---|---|
| Sang **Tab B**, nhập email + mật khẩu tài khoản doanh nghiệp, bấm **Đăng nhập** | "Bây giờ em chuyển sang góc nhìn của nhân viên doanh nghiệp. Em đăng nhập vào bảng điều khiển." |

_(Giải thích: đăng nhập trả về JWT. Trong token có `tenant_id` của doanh nghiệp — mọi dữ liệu sau đó
đều bị khoá theo doanh nghiệp này, không thấy dữ liệu công ty khác.)_

### Bước 2.2 — Vào Hộp thư, thấy hội thoại vừa chuyển

| Thao tác | Đọc / Nói |
|---|---|
| Hệ thống tự vào **Hộp thư**. Bấm vào hội thoại mới nhất (khách web) | "Đây là hộp thư. Cuộc trò chuyện vừa nãy của khách đã nằm ở đây. Em bấm vào để xem." |
| Chỉ vào panel bên phải | "Bên phải là **ngữ cảnh**: thông tin khách, lịch sử, để nhân viên nắm nhanh mà không cần đọc lại từ đầu." |

_(Giải thích: hộp thư cập nhật qua WebSocket. **Lưu ý thật:** chuông/popup báo tin mới chưa làm xong —
nếu tin không tự nhảy, chỉ cần bấm vào hội thoại hoặc tải lại trang là thấy.)_

### Bước 2.3 — Nhân viên trả lời khách

| Thao tác | Đọc / Nói |
|---|---|
| Gõ một câu trả lời, ví dụ: **"Chào chị Lan, em là tư vấn viên, em hỗ trợ mình ngay ạ"** rồi gửi | "Nhân viên trả lời trực tiếp." |
| Quay lại **Tab A** (khung chat khách) | "Và bên phía khách, tin nhắn của nhân viên hiện ra. Vậy là một cuộc trò chuyện đi trọn: bot trả lời phần tự động, người xử lý phần cần con người." |

---

## PHẦN 3 — Quản lý khách & phân tích (2 phút)

### Bước 3.1 — Cơ hội tiềm năng (lead) + chấm điểm

| Thao tác | Đọc / Nói |
|---|---|
| Menu trái → **Bán hàng → Cơ hội tiềm năng** | "Thông tin khách để lại lúc nãy đã thành một 'cơ hội tiềm năng'." |
| Bấm vào một lead, chỉ vào **điểm** | "Mỗi lead có một **điểm** để nhân viên biết ai nên ưu tiên gọi trước." |

> ⚠️ **Nói cho đúng trước hội đồng:** điểm lead này tính bằng **bộ quy tắc có trọng số**
> (ví dụ: có số điện thoại +X, hỏi về giá +Y…), **không phải mô hình học máy huấn luyện**.
> Phần học máy thật của đồ án là **bộ định tuyến ý định** ở Phần 1. Đừng gọi chấm điểm lead là "AI train".

### Bước 3.2 — Phân tích hội thoại

| Thao tác | Đọc / Nói |
|---|---|
| Menu trái → **Phân tích → Hội thoại** | "Đây là thống kê: bao nhiêu phần trăm lượt bot tự xử, bao nhiêu phần chuyển người." |
| → **Phân tích → Chủ đề** | "Hệ thống tự gom câu hỏi của khách thành các chủ đề, để doanh nghiệp biết khách hay hỏi gì nhất." |
| → **Phân tích → Hiệu quả AI** _(tuỳ chọn)_ | "Và đây là chỗ theo dõi hiệu quả AI: tỉ lệ lượt KHÔNG phải gọi mô hình ngôn ngữ — mục tiêu của em là càng nhiều lượt xử bằng rule/ML càng tốt để tiết kiệm chi phí." |

---

## PHẦN 4 — Nhúng mã chatbot vào website bất kỳ (1 phút) _(tuỳ chọn, điểm cộng)_

| Thao tác | Đọc / Nói |
|---|---|
| Menu trái → **Cài đặt → Widget** | "Doanh nghiệp muốn gắn chatbot lên web của họ thì vào đây." |
| Chỉ vào ô **đoạn mã nhúng**, bấm **Sao chép** | "Hệ thống sinh sẵn một đoạn mã. Doanh nghiệp chỉ cần dán đoạn này vào website của họ là chatbot hiện lên — đúng như trang web Ngân Hà ở đầu video." |
| Chỉ vào **Xem trước** | "Có cả bản xem trước ngay tại đây để chỉnh màu, lời chào trước khi gắn thật." |

_(Giải thích: đoạn mã là `<script src=".../widget.js" data-widget-key="..." data-api-url="...">`. `widget-key`
xác định doanh nghiệp; chỉ những tên miền trong danh sách cho phép mới gọi được API — chống giả mạo.)_

---

## Câu chốt kết video

> "Tóm lại, nền tảng của em cho phép một doanh nghiệp: nhúng chatbot AI lên website chỉ bằng một đoạn mã;
> chatbot trả lời có căn cứ từ tài liệu riêng của họ và có trích dẫn; tự biết khi nào nên chuyển cho người thật;
> và toàn bộ hội thoại, khách hàng, số liệu đều quản lý được trong một bảng điều khiển. Điểm cốt lõi là thứ tự
> xử lý **Rule → Máy học → Mô hình ngôn ngữ**, để vừa trả lời tốt vừa tiết kiệm chi phí. Em xin cảm ơn."

---

## Mẹo quay

- **Mỗi câu hỏi chờ bot xong hẳn** mới nói tiếp — đừng chồng tiếng lên lúc đang "nghĩ".
- Nếu một câu bot trả lời chưa ưng, **quay lại hỏi lại** câu khác — đừng sửa gì trong lúc quay.
- Nếu AWS trục trặc giữa chừng: có **bản dự phòng trên laptop** — web khách `https://nganha.crmai.id.vn`,
  cùng kịch bản y hệt. (Xem `scripts/demo/CHAY-TAY-DEMO.md`.)
- Quay **từng phần một**, ghép lại sau, sẽ nhẹ nhàng hơn quay một mạch.
