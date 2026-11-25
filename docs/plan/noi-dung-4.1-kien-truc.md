# 4.1 Kiến trúc triển khai hệ thống

> Bản thảo nội dung chữ để chèn vào `NhomX_...docx`. Mọi con số trong mục này đều đếm trực tiếp
> từ mã nguồn hoặc lấy từ báo cáo thực nghiệm có lệnh tái lập; số nào chưa đo thì ghi rõ "chưa đo".

---

## 4.1.1 Tổng quan kiến trúc microservice

Hệ thống được tách thành nhiều dịch vụ nhỏ, mỗi dịch vụ chạy trong một vùng chứa Docker riêng.
Toàn bộ gồm **mười tám vùng chứa**, khai báo trong hai tệp Compose: `docker-compose.yml` dựng
mười lăm vùng chứa của nền tảng, còn `inference/compose.inference.yml` dựng ba vùng chứa chạy mô
hình. Hình 4.1 xếp chúng theo đúng đường đi của một yêu cầu, từ phía khách sang tới lớp lưu trữ.

![Hình 4.1. Kiến trúc triển khai hệ thống](sodo1-trien-khai.png)

**Bảng 4.1 — Các vùng chứa theo tầng**

| Tầng | Vùng chứa | Vai trò |
|---|---|---|
| Giao diện | `web-widget` (:5174) | Khung chat nhúng vào website của doanh nghiệp |
| | `web-dashboard` (:5173) | Màn hình làm việc của nhân viên, React + Vite |
| Cổng vào | `gateway` (:8080) | Điểm vào duy nhất: định tuyến, CORS, giới hạn nhịp |
| | `eureka-server` (:8761) | Khám phá dịch vụ, mọi dịch vụ tự đăng ký |
| Nghiệp vụ | `java-core` (:8081) | Spring Boot 3.3 / Java 21, toàn bộ nghiệp vụ CRM |
| Trí tuệ nhân tạo | `ai-service` (:8000) | FastAPI, điều phối hội thoại và hỏi đáp tài liệu |
| | `ai-worker` | Nạp tài liệu chạy nền, tiêu thụ việc từ Kafka |
| Suy luận | `ai-classify` (:8083) | Phân loại ý định |
| | `ai-embed` (:8091) | Sinh vector ngữ nghĩa |
| | `ai-rerank` (:8082) | Xếp hạng lại kết quả tìm kiếm |
| Dữ liệu | `postgres` + pgvector | Cơ sở dữ liệu quan hệ kiêm kho vector |
| | `kafka` + `zookeeper` | Hàng đợi sự kiện |
| | `rustfs` | Kho tệp tài liệu theo giao thức S3 |
| | `redis` | Phiên làm việc và khoá phân tán |
| Quan sát | `prometheus` (:9090) | Thu chỉ số |
| | `grafana` (:3000) | Bảng theo dõi |

Việc chia nhỏ như vậy không nhằm chạy theo xu hướng. Ba ranh giới dưới đây được đặt ra để giải
quyết ba vấn đề cụ thể, và mỗi ranh giới đều có một cơ chế tự động canh giữ chứ không chỉ là quy
ước giữa hai người viết mã.

**Thứ nhất, dịch vụ trí tuệ nhân tạo không được ghi thẳng vào bảng nghiệp vụ.** Muốn thay đổi dữ
liệu khách hàng, `ai-service` phải gọi giao diện lập trình của `java-core` hoặc phát một sự kiện
lên Kafka. Lý do là giữ một nơi duy nhất chịu trách nhiệm về tính đúng của dữ liệu khách hàng:
mọi quy tắc nghiệp vụ, mọi ràng buộc toàn vẹn, mọi ghi chép kiểm toán đều nằm trong `java-core`.
Quyết định này được ghi thành ADR-0002 và được thực thi ở tầng cơ sở dữ liệu — vai trò `ai_app`
không hề được cấp quyền `USAGE` trên lược đồ `engagement`, nên ngay cả khi lập trình viên viết
nhầm một câu lệnh, cơ sở dữ liệu vẫn từ chối.

**Thứ hai, dịch vụ trí tuệ nhân tạo không được chứa thư viện máy học.** Mô hình chạy ở ba vùng
chứa suy luận riêng, dựng từ ảnh `ai-inference`. Nhờ vậy ảnh của `ai-service` giữ ở mức khoảng
235 MB thay vì trên một gigabyte, khởi động nhanh và có thể cập nhật độc lập với mô hình. Ranh
giới này được canh bằng một cổng chặn trong quy trình tích hợp liên tục, trình bày ở mục 4.1.6.

**Thứ ba, mọi truy vấn đều lọc theo doanh nghiệp ở tầng cơ sở dữ liệu**, không tin tầng ứng dụng.
Cơ chế cụ thể được trình bày ngay ở mục kế tiếp.

Hệ thống còn dùng Eureka để khám phá dịch vụ (ADR-0004), thay vì ghi cứng địa chỉ. Khi một dịch
vụ khởi động, nó tự đăng ký; các dịch vụ khác tra tên thay vì tra địa chỉ mạng. Cách này cho phép
thêm bớt bản sao của một dịch vụ mà không phải sửa cấu hình ở nơi khác.

---

## 4.1.2 Cách ly dữ liệu giữa các doanh nghiệp

Đây là yêu cầu cốt lõi của một nền tảng cho nhiều doanh nghiệp dùng chung: dữ liệu của doanh
nghiệp này tuyệt đối không được lọt sang doanh nghiệp khác, kể cả khi lập trình viên viết thiếu
điều kiện lọc.

Cách làm thông thường là thêm `WHERE tenant_id = ?` vào mọi câu truy vấn. Cách đó có một điểm yếu
chí mạng: nó phụ thuộc vào việc *không ai quên*. Chỉ cần một câu truy vấn thiếu điều kiện là rò
rỉ dữ liệu, mà loại lỗi này rất khó phát hiện khi thử nghiệm với một doanh nghiệp duy nhất.

Hệ thống chọn cách khác, dùng cơ chế **Row Level Security** sẵn có của PostgreSQL (ADR-0001).
Hình 4.2 mô tả luồng xử lý.

![Hình 4.2. Cách ly dữ liệu giữa các doanh nghiệp](sodo2-cach-ly-tenant.png)

Mỗi bảng nghiệp vụ được bật chính sách bảo mật ở mức dòng, so sánh cột `tenant_id` với một biến
phiên tên `app.tenant_id`. Trước mỗi truy vấn, `java-core` đặt biến đó bằng câu lệnh
`SET LOCAL app.tenant_id = ...`, **trong cùng một giao dịch** với câu truy vấn. Giá trị
`tenant_id` luôn lấy từ ngữ cảnh đã xác thực, không bao giờ lấy từ thân yêu cầu, chuỗi truy vấn
hay đường dẫn — nếu lấy từ đó thì kẻ tấn công chỉ cần sửa một tham số là đọc được dữ liệu của
doanh nghiệp khác.

Hệ quả đáng giá nhất của thiết kế này là **hỏng thì hỏng an toàn**. Khi lập trình viên quên đặt
biến phiên, `app.tenant_id` rỗng, chính sách không khớp dòng nào và câu truy vấn trả về tập rỗng.
Lỗi lộ ra ngay dưới dạng "không thấy dữ liệu" — dễ phát hiện, không gây hại. Ngược lại, nếu lọc ở
tầng ứng dụng mà quên, hệ thống sẽ trả về *dữ liệu của tất cả các doanh nghiệp* và không ai biết
cho tới khi quá muộn.

Hệ thống dùng hai vai trò cơ sở dữ liệu tách bạch: `crm_app` là vai trò chạy thật, chịu chính
sách bảo mật; `crm_owner` là chủ sở hữu, bỏ qua chính sách và chỉ dùng khi chạy migration.

Ba bảng là ngoại lệ có chủ đích của quy tắc "mọi bảng nghiệp vụ đều có `tenant_id`":

- `platform.tenants` — chính nó *là* doanh nghiệp, nên chính sách so trên cột `id`.
- `platform.subscription_plans` — danh mục gói dịch vụ dùng chung, không bật chính sách, vai trò
  `crm_app` chỉ được quyền `SELECT`.
- `analytics.processed_events` — có cột `tenant_id` nhưng không bật chính sách, vì đây là hạ tầng
  chống xử lý trùng và bộ tiêu thụ phải đọc xuyên doanh nghiệp.

Để cơ chế này không trở thành lời hứa suông, quy trình tích hợp liên tục dành hẳn **một công việc
riêng chỉ để chạy bộ kiểm thử cách ly**, tách khỏi bộ kiểm thử chức năng. Trong tệp cấu hình có
ghi một yêu cầu bắt buộc: công việc này *phải đỏ được*. Cách kiểm chứng là cố tình làm hỏng một
trường hợp rồi đẩy lên một nhánh nháp; nếu công việc vẫn xanh thì nó vô dụng và phải sửa.

---

## 4.1.3 Luồng xử lý một lượt chat

Hình 4.3 mô tả đường đi của một tin nhắn, từ lúc khách gõ chữ cho tới lúc số liệu lên bảng phân
tích. Cổng vào `gateway` được lược bớt trong hình cho gọn.

![Hình 4.3. Luồng xử lý một lượt chat](sodo3-luot-chat.png)

Khách gõ câu hỏi vào khung chat nhúng. Khung chat gọi `POST /api/v1/widget/messages`, đi qua cổng
vào tới `java-core`. Tại đây hệ thống kiểm hạn mức của gói thuê bao và lưu tin nhắn, rồi gọi
`POST /v1/ai/chat` sang `ai-service`.

`ai-service` gửi câu hỏi sang `ai-classify` để phân loại ý định. Kết quả trả về là một nhãn trong
bảy ý định đã cam kết, kèm độ tự tin. Từ đây luồng rẽ hai nhánh:

- **Độ tự tin dưới ngưỡng 0,65.** Hệ thống trả về nhánh `CLARIFY`, tức hỏi lại khách cho rõ.
  Chặng này **không gọi mô hình ngôn ngữ**, nên không phát sinh chi phí và trả lời gần như tức
  thì. Lý do của lựa chọn này được trình bày ở mục 4.1.4.
- **Đủ tự tin.** `ai-service` tìm tài liệu liên quan trong cơ sở dữ liệu bằng hai làn song song,
  lấy ba mươi ứng viên mỗi làn (mục 4.1.5), rồi gửi câu hỏi kèm ngữ cảnh sang mô hình ngôn ngữ và
  nhận câu trả lời. Câu trả lời đi ngược về `java-core`, qua cổng vào, về khung chat.

Sau khi khách đã nhận được câu trả lời, `ai-service` phát một sự kiện `ai.turn.completed` lên
Kafka. `java-core` tiêu thụ sự kiện này và cộng dồn vào bảng `analytics.metrics_daily` để trang
"Hiệu quả tác tử AI" đọc.

Chặng cuối này có hai đặc điểm đáng nói.

**Nó chạy nền, khách không phải chờ.** Thư viện `aiokafka` chờ máy chủ môi giới tới bốn mươi giây
khi Kafka chậm hoặc chết. Chặn lượt chat để chờ ghi số liệu nghĩa là biến một câu trả lời đúng
thành một câu trả lời trễ bốn mươi giây — chỉ vì số liệu. Vì vậy hệ thống chỉ tạo một tác vụ nền
rồi trả về ngay; lỗi được nuốt nhưng không im lặng, mà ghi vào nhật ký mức `ERROR` và tăng một bộ
đếm để giám sát. Đánh đổi đã biết trước: nếu `ai-service` dừng đột ngột giữa lúc tác vụ đang
chạy, sự kiện của đúng lượt đó bị mất; dòng ghi trong bảng `ai.ai_interactions` vẫn còn để đối
soát.

**Sự kiện không chở nội dung chat.** Thông điệp trên Kafka chỉ mang số đo — số token, chi phí, độ
trễ, nhãn ý định — chứ không mang câu hỏi của khách hay câu trả lời. Nội dung chat là dữ liệu cá
nhân theo Nghị định 13, mà thông điệp trên Kafka được giữ lại bảy ngày và nhiều bộ tiêu thụ cùng
đọc được.

---

## 4.1.4 Phân loại ý định và định tuyến

Mỗi tin nhắn của khách đều đi qua bộ phân loại ý định trước mọi xử lý khác. Mục tiêu là chọn
nhánh xử lý **rẻ nhất mà vẫn đủ đúng**: gọi mô hình ngôn ngữ tốn khoảng 2.500 mili-giây và phát
sinh chi phí theo số token, trong khi bộ phân loại chạy trên CPU chỉ mất vài chục mili-giây.

Bộ phân loại có ba tầng, mô tả ở Hình 4.4.

![Hình 4.4. Bộ phân loại ý định ba tầng](sodo4-router-3-tang.png)

**Tầng một — luật từ khoá.** Khớp mẫu trên câu của khách. Khớp thì trả nhãn ngay với độ tự tin
0,93 – 0,98, không cần tới mô hình.

**Tầng hai — mô hình thống kê.** Câu được biểu diễn bằng kỹ thuật *feature hashing* trên từ và
n-gram ký tự, băm vào 1.024 chiều với trọng số IDF, rồi phân loại bằng hồi quy logistic. Mô hình
được xuất sang định dạng ONNX và lượng tử hoá xuống số nguyên 8 bit để chạy trên CPU.

**Tầng ba — bỏ phiếu trắng.** Nếu độ tự tin của tầng hai dưới ngưỡng τ = 0,65, hệ thống **không
đưa ra nhãn nào** mà chuyển sang nhánh hỏi lại khách.

Tầng ba là điểm thiết kế đáng chú ý nhất, và cũng là chỗ dễ bị hiểu nhầm là điểm yếu. Lập luận
đằng sau nó như sau: trong bối cảnh chăm sóc khách hàng, một câu trả lời sai tốn kém hơn nhiều so
với một câu hỏi lại. Trả lời sai về chính sách bảo hành hay giá bán có thể dẫn tới khiếu nại,
trong khi hỏi lại chỉ tốn của khách thêm một lượt gõ. Vì vậy hệ thống được thiết kế để **thà
không biết còn hơn đoán bừa**.

**Bảng 4.2 — Kết quả đo trên tập kiểm thử người thật**

Tập kiểm thử gồm 200 câu do người gõ tay, 28–30 câu mỗi ý định, tách biệt hoàn toàn với tập huấn
luyện.

| Chỉ số | Giá trị |
|---|---|
| Macro-F1 | **0,712** |
| Khoảng tin cậy 95% (bootstrap, B = 1.000) | [0,6606 ; 0,7747] |
| Accuracy | 0,725 |
| Độ trễ p95 một câu trên CPU hai luồng (INT8) | **72,4 ms** |
| Tỉ lệ bỏ phiếu trắng | 39,5% |

Phân tích theo tầng cho thấy thiết kế ba tầng hoạt động đúng như dự định: tầng một xử lý 72 câu
với độ chính xác 79%; tầng hai, trong 49 câu có độ tự tin từ 0,65 trở lên, đạt độ chính xác 92%;
79 câu còn lại (39,5%) rơi vào nhánh bỏ phiếu trắng. Trong nhóm bỏ phiếu trắng, nhãn mà mô hình
đoán chỉ đúng 52% — tức là nếu ép mô hình phải trả lời, gần một nửa số câu đó sẽ sai. Con số này
xác nhận rằng hỏi lại là hành vi đúng, không phải né tránh.

Cần nói thẳng về giới hạn: Macro-F1 0,712 là mức khiêm tốn, và tỉ lệ hỏi lại 39,5% là cao hơn
mong muốn. Nguyên nhân chính là tập huấn luyện được sinh bằng khuôn mẫu chứ không phải hội thoại
thật. **Đồng thuận gán nhãn (Cohen's Kappa) hiện chưa đo**, nên cũng chưa biết trần chất lượng
của tập kiểm thử là bao nhiêu; phiếu gán nhãn mù đã chuẩn bị sẵn, cần người thứ hai hoàn tất mới
tính được.

---

## 4.1.5 Tìm kiếm lai cho hỏi đáp tài liệu

Khi hệ thống cần trả lời dựa trên tài liệu của doanh nghiệp, câu hỏi của khách phải được dùng để
tìm những đoạn văn bản liên quan. Hệ thống chạy **hai làn tìm kiếm song song** (ADR-0006), như
mô tả ở Hình 4.5.

![Hình 4.5. Tìm kiếm lai cho hỏi đáp tài liệu](sodo5-tim-kiem-lai.png)

Lý do chạy hai làn là **chúng hỏng theo hai kiểu khác nhau**:

- **Làn vector** biểu diễn câu hỏi và đoạn văn bản thành vector ngữ nghĩa bằng mô hình bge-m3,
  rồi tìm theo khoảng cách trong chỉ mục HNSW của pgvector. Làn này bắt được những cách diễn đạt
  khác nhau cùng một ý, nhưng thường trượt tên riêng, mã sản phẩm và con số.
- **Làn từ khoá** tìm toàn văn bằng `ts_vector` của PostgreSQL trên một cột bỏ dấu được sinh tự
  động, dùng công thức xếp hạng BM25. Làn này ngược lại: bắt chính xác mã sản phẩm và con số,
  nhưng trượt khi khách diễn đạt khác đi.

Mỗi làn lấy ba mươi ứng viên. Hai danh sách được hợp nhất bằng **Reciprocal Rank Fusion** với
tham số k = 60. Điểm mấu chốt của RRF là nó **chỉ dùng thứ hạng**, không dùng điểm số — nhờ vậy
không phải chuẩn hoá hai thang điểm vốn không cùng đơn vị. Đây là lý do chọn RRF thay vì cộng
điểm có trọng số.

Mười hai ứng viên đầu sau hợp nhất được đưa sang chặng xếp hạng lại bằng mô hình cross-encoder
`bge-reranker-v2-m3`, rút xuống năm đoạn cuối cùng. Chặng này đặt sau một cờ tính năng và
**mặc định đang tắt**.

**Bảng 4.3 — Kết quả đo trên bộ vàng v1 (100 câu có đáp án)**

| Cấu hình | recall@5 | nDCG@5 |
|---|---|---|
| Chỉ làn vector | 0,800 | 0,678 |
| Chỉ làn từ khoá | 0,530 | 0,410 |
| Lai, hợp nhất RRF | 0,740 | 0,631 |

Kết quả này đi ngược kỳ vọng ban đầu: bản lai thấp hơn bản chỉ dùng vector 6,0 điểm recall@5.
Tuy nhiên khoảng tin cậy 95% của hiệu số là [−13 ; +1], tức **chênh lệch chưa có ý nghĩa thống
kê**. Nhóm vẫn giữ bản lai, vì hai lý do.

Thứ nhất, lập luận "hai làn bù nhau" có thấy được, nhưng chỉ ở nhóm câu không dấu: ở nhóm này
làn vector chỉ đạt 0,29 trong khi bản lai đạt 0,43. Khách nhắn tin thật gõ không dấu rất nhiều,
mà bộ vàng hiện chỉ có 14% câu không dấu — nghĩa là phép đo đang đánh giá thấp lợi ích của bản
lai trong điều kiện sử dụng thực tế.

Thứ hai, việc chỉnh trọng số trên chính bộ vàng dùng để đánh giá là làm hỏng phép đo
(overfitting). Nhóm chọn giữ cấu hình đã quyết, ghi nhận con số thật, và nêu rõ đây là điểm cần
đo lại khi có bộ vàng phản ánh đúng tỉ lệ câu không dấu.

---

## 4.1.6 Quy trình tích hợp liên tục

Hệ thống có hai quy trình tự động chạy trên GitHub Actions: `ci-java-core` cho làn CRM và
`ci-module-ai` cho làn trí tuệ nhân tạo. Hình 4.6 mô tả cấu trúc.

![Hình 4.6. Quy trình tích hợp liên tục và các cổng chặn](sodo6-ci-cd.png)

Điều đáng nói không phải là "có tích hợp liên tục", vì hầu như dự án nào cũng có. Điều đáng nói
là **bốn cổng chặn được thiết kế để bắt đúng những sai lầm mà đồ án này dễ mắc**, chứ không phải
những phép kiểm chung chung.

**Bảng 4.4 — Bốn cổng chặn**

| Cổng | Kiểm điều gì | Ngăn sai lầm nào |
|---|---|---|
| 1 | Tìm `onnxruntime`, `torch`, `xgboost` trong ảnh `ai-service` — kết quả phải rỗng | Lỡ kéo thư viện máy học vào dịch vụ web |
| 2 | Dung lượng ảnh `ai-service` dưới 400 MB | Ảnh phình do phụ thuộc không chặn trần |
| 3 | Ảnh `ai-inference` không được chứa `torch` | Dùng nhầm bản đầy đủ thay vì bản chạy suy luận |
| 4 | Bộ kiểm thử cách ly doanh nghiệp, chạy thành công việc riêng | Rò rỉ dữ liệu giữa các doanh nghiệp |

Bộ kiểm thử của `java-core` chạy với Testcontainers, tức là dựng PostgreSQL và Kafka **thật**
trong vùng chứa chứ không dùng bản giả lập. Lý do: cách ly dữ liệu là một tính năng của
PostgreSQL; nếu thay cơ sở dữ liệu bằng bản giả lập thì bộ kiểm thử không còn chứng minh được
điều cần chứng minh. Lần chạy ngày 21/11/2026 cho kết quả **312 trường hợp, không có lỗi, không
có trường hợp nào bị bỏ qua**.

Một sự việc thực tế cho thấy các cổng chặn này không thừa. Ngày 13/11/2026, thư viện `pymupdf`
được khai báo là `>=1.24` mà không chặn trần. Thư viện này lên phiên bản 2.x và kéo theo hai gói
phụ thuộc mới, hai gói đó lại phụ thuộc `onnxruntime`. Không ai sửa một dòng mã nào, nhưng ảnh
`ai-service` phình từ **232 MB lên 1,3 GB** và vi phạm ranh giới "không chứa thư viện máy học".
Cổng chặn phát hiện ra; phụ thuộc đã được ghim lại thành `pymupdf>=1.24,<2`, ảnh trở về 235 MB.
Nếu không có cổng chặn, sai lệch này sẽ lặng lẽ đi vào bản phát hành.

---

## 4.1.7 Mô hình dữ liệu

Toàn hệ thống có **bốn mươi bảng với 529 cột**, chia theo quyền sở hữu thành hai làn:
`java-core` giữ ba mươi bảng (390 cột) thuộc các lược đồ `platform`, `engagement`, `sales`,
`analytics`; `ai-service` giữ mười bảng (139 cột) thuộc `knowledge`, `ai`, `integration`.

Vì số lượng bảng lớn, mô hình được trình bày thành ba hình tách theo đúng ranh giới nói trên.
Mỗi ô chỉ liệt kê khoá chính và các cột đáng kể; danh sách đầy đủ xem phụ lục.

- **Hình 4.7 — làn trí tuệ nhân tạo** (10 bảng): kho tri thức, xử lý một lượt chat, gọi công cụ
  ngoài, phân cụm chủ đề.
- **Hình 4.8 — nền tảng và số liệu** (14 bảng): doanh nghiệp và thuê bao, tài khoản và phân
  quyền, nhật ký kiểm toán và hộp thư đi sự kiện, các bảng tổng hợp số liệu.
- **Hình 4.9 — liên hệ, hội thoại và bán hàng** (16 bảng): liên hệ và thẻ, kênh và hội thoại,
  lead và chấm điểm, phễu và giao dịch.

![Hình 4.7. Mô hình dữ liệu — làn AI](sodo7-lop-du-lieu-ai.png)

![Hình 4.8. Mô hình dữ liệu — nền tảng và số liệu](sodo8-lop-du-lieu-nen-tang.png)

![Hình 4.9. Mô hình dữ liệu — liên hệ, hội thoại và bán hàng](sodo9-lop-du-lieu-nghiep-vu.png)

Hai chi tiết trong mô hình này đáng được nhấn mạnh.

**Bốn chỗ hai làn tham chiếu nhau mà cố tình không có khoá ngoại.** Cột
`ai.ai_interactions.conversation_id`, `ai.ai_interactions.message_id`,
`ai.topic_cluster_assignments.conversation_id` đều mang khoá của lược đồ `engagement`, và chiều
ngược lại là `engagement.messages.ai_interaction_id`. Cả bốn đều không khai báo ràng buộc khoá
ngoại, vì vai trò `ai_app` không được cấp cả quyền `USAGE` trên lược đồ `engagement` (ADR-0002).
Đây là một đánh đổi có ý thức: mất một lớp bảo đảm toàn vẹn do cơ sở dữ liệu cung cấp, đổi lấy
việc mô hình ngôn ngữ không có bất kỳ đường nào chạm thẳng vào bảng nghiệp vụ. Tính toàn vẹn
được bảo đảm ở tầng ứng dụng và bằng kiểm thử.

**Cột `sales.leads.source_conversation_id`.** Đây là chỗ một cuộc trò chuyện với chatbot trở
thành một cơ hội bán hàng được ghi nhận trong hệ thống quản lý khách hàng. Một cột duy nhất,
nhưng nó chính là lý do tồn tại của đề tài: nối phần trả lời tự động vào phần nghiệp vụ, thay vì
để chatbot là một tiện ích tách rời.

---

> **Ghi chú kỹ thuật khi biên tập.** Tệp `docs/erd-mermaid.md` trong kho mã là bản chụp cũ, ghi
> 33 bảng và sinh từ 24 tệp migration. Số liệu trong mục 4.1.7 đếm trực tiếp từ các tệp `.sql`
> hiện hành (40 bảng). Cần sinh lại tệp đó trước khi nộp để hai nơi không vênh nhau.
