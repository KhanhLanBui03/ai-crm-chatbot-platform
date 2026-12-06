# 4.3 Kiểm thử hệ thống

> Bản thảo nội dung chữ để chèn vào `NhomX_...docx`.
> Mọi con số đếm trực tiếp từ mã nguồn ngày 29/11/2026; số nào chưa chạy đo thì ghi rõ.

---

## 4.3.1 Chiến lược kiểm thử

Bộ kiểm thử được tổ chức theo ba tầng quen thuộc — kiểm thử đơn vị, kiểm thử tích hợp, kiểm thử
đầu-cuối — nhưng có một lựa chọn đi ngược thông lệ cần giải thích.

Kiểm thử tích hợp chạy trên PostgreSQL và Kafka thật, không dùng bản giả lập. Hệ thống dùng
Testcontainers để dựng cơ sở dữ liệu và hàng đợi thật trong vùng chứa cho mỗi lần chạy.

Lựa chọn này làm bộ kiểm thử chậm hơn đáng kể so với dùng bản giả lập trong bộ nhớ. Lý do chấp
nhận cái giá đó: cách ly dữ liệu giữa các doanh nghiệp là một tính năng của PostgreSQL, chứ
không phải của mã ứng dụng. Chính sách Row Level Security, biến phiên `app.tenant_id`, sự khác
nhau giữa vai trò `crm_app` và `crm_owner` — không có thứ nào trong số đó tồn tại ở một cơ sở dữ
liệu giả lập. Nếu thay PostgreSQL bằng bản giả lập, bộ kiểm thử vẫn xanh nhưng không còn chứng
minh được điều quan trọng nhất cần chứng minh. Lý lẽ tương tự áp dụng cho tìm kiếm toàn văn
tiếng Việt không dấu, cho kiểu dữ liệu `vector` của pgvector, và cho cơ chế chống xử lý trùng
của bộ tiêu thụ Kafka.

---

## 4.3.2 Quy mô bộ kiểm thử

**Bảng 4.5 — Số lượng kiểm thử theo mô-đun** (đếm trực tiếp từ mã nguồn, 29/11/2026)

| Mô-đun | Số tệp | Số hàm kiểm thử | Ghi chú |
|---|---|---|---|
| `java-core` | 32 | 291 | 285 `@Test` + 6 `@ParameterizedTest` |
| `ai-service` | 48 | 487 | 328 đơn vị + 159 tích hợp |
| `inference` | 5 | 30 | Thuật toán phân cụm, phân loại |
| **Tổng** | **85** | **808** | |

Kết quả chạy thực tế của `java-core` ngày 29/11/2026, trên nhánh tích hợp đã gộp các thay đổi
mới nhất:

```
mvn -o -f java-core/pom.xml test
→ Tests run: 321, Failures: 0, Errors: 0, Skipped: 0
→ BUILD SUCCESS
```

Con số 321 lớn hơn 291 vì sáu phương thức tham số hoá bung thành nhiều trường hợp khi chạy.

Bộ kiểm thử của `ai-service` hiện chưa có số liệu chạy trọn bộ. Máy phát triển dùng Windows,
mà thư viện `psycopg` không chạy được ở chế độ bất đồng bộ trên vòng lặp sự kiện mặc định của
Windows, nên phần kiểm thử tích hợp không thực thi được tại chỗ. Số liệu này cần đo lại trên
môi trường Linux trước khi nộp.

---

## 4.3.3 Kịch bản kiểm thử theo nhóm chức năng

**Bảng 4.6 — Khung chat và tiếp nhận khách**

| STT | Chức năng | Dữ liệu đầu vào | Kết quả mong đợi | Trạng thái |
|---|---|---|---|---|
| 1.1 | Nhúng khung chat | Khoá widget hợp lệ, tên miền đã đăng ký | Khung chat hiện, tải lời chào đã cấu hình | Đạt |
| 1.2 | Chặn tên miền lạ | Khoá widget hợp lệ, tên miền chưa đăng ký | Máy chủ trả 403, khung chat tự gỡ khỏi trang | Đạt |
| 1.3 | Khôi phục hội thoại | Tải lại trang sau khi đã trò chuyện | Hiện lại toàn bộ tin nhắn cũ | Đạt |
| 1.4 | Gửi tin trước khi mở phiên xong | Bấm gửi liên tiếp lúc vừa tải trang | Chỉ mở một phiên, không tạo hai hội thoại | Đạt |
| 1.5 | Thuê bao hết hạn | Doanh nghiệp có thuê bao đã hết hạn | Khung chat đóng phiên, không gọi mô hình | Đạt |

**Bảng 4.7 — Hội thoại và chuyển giao**

| STT | Chức năng | Dữ liệu đầu vào | Kết quả mong đợi | Trạng thái |
|---|---|---|---|---|
| 2.1 | Chatbot trả lời có dẫn nguồn | Câu hỏi khớp tài liệu trong kho | Trả lời kèm trích dẫn đoạn văn bản nguồn | Đạt |
| 2.2 | Hỏi lại khi không đủ tự tin | Câu mơ hồ, độ tự tin dưới 0,65 | Trả nhánh `CLARIFY`, không gọi mô hình ngôn ngữ | Đạt |
| 2.3 | Chuyển cho nhân viên | Khách bấm "Gặp nhân viên" | Hội thoại vào hàng chờ, bật ô để lại thông tin | Đạt |
| 2.4 | Khách để lại thông tin | Tên và số điện thoại | Tạo liên hệ mới trong danh bạ, gắn hội thoại | Đạt |
| 2.5 | Nhân viên trả lời | Nội dung tin nhắn | Khách thấy ngay trong khung chat | Đạt |
| 2.6 | Tự phân công | Hội thoại mới vào hàng chờ | Giao cho nhân viên theo quy tắc đã đặt | Đạt |
| 2.7 | Cảnh báo quá hạn | Hội thoại đã giao, quá thời hạn phản hồi | Hiện cảnh báo trong hộp thư | Đạt |

**Bảng 4.8 — Khách hàng và danh bạ**

| STT | Chức năng | Dữ liệu đầu vào | Kết quả mong đợi | Trạng thái |
|---|---|---|---|---|
| 3.1 | Tìm không dấu | Chuỗi `giao hang` | Tìm ra bản ghi chứa `giao hàng` | Đạt |
| 3.2 | Cảnh báo trùng | Số điện thoại đã tồn tại | Cảnh báo trước khi lưu | Đạt |
| 3.3 | Gắn thẻ hàng loạt | Chọn nhiều liên hệ, chọn một thẻ | Gắn thẻ cho toàn bộ liên hệ đã chọn | Đạt |
| 3.4 | Ghi chú có ghim | Nội dung ghi chú, bật ghim | Ghi chú nổi lên đầu danh sách | Đạt |
| 3.5 | Xoá dữ liệu cá nhân | Yêu cầu xoá theo liên hệ | Xoá đúng phạm vi, không chạm liên hệ khác | Đạt |

**Bảng 4.9 — Lead, giao dịch và phễu**

| STT | Chức năng | Dữ liệu đầu vào | Kết quả mong đợi | Trạng thái |
|---|---|---|---|---|
| 4.1 | Tạo lead từ hội thoại | Hội thoại có ý định mua | Lead mới giữ liên kết về hội thoại gốc | Đạt |
| 4.2 | Chặn trùng lead | Khách đã có lead đang mở | Cảnh báo, không tạo lead thứ hai | Đạt |
| 4.3 | Loại lead | Chọn một trong sáu lý do | Bắt buộc có lý do mới cho lưu | Đạt |
| 4.4 | Chuyển lead thành giao dịch | Lead đủ điều kiện | Tạo giao dịch, giữ liên kết về lead | Đạt |
| 4.5 | Kéo thả trong phễu | Kéo giao dịch sang giai đoạn khác | Ghi lịch sử kèm thời gian nằm ở giai đoạn cũ | Đạt |
| 4.6 | Kéo vào cột "thua" | Thả vào giai đoạn thua | Buộc chọn lý do trước khi hoàn tất | Đạt |
| 4.7 | Khoá bản ghi của người khác | Giao dịch do nhân viên khác phụ trách | Chỉ cho xem, không cho sửa | Đạt |

**Bảng 4.10 — Hạn mức, số liệu và tuân thủ**

| STT | Chức năng | Dữ liệu đầu vào | Kết quả mong đợi | Trạng thái |
|---|---|---|---|---|
| 5.1 | Cảnh báo chạm 80% hạn mức | Mức dùng đạt ngưỡng | Hiện cảnh báo, ghi mốc thời gian thật | Đạt |
| 5.2 | Hết hạn mức | Mức dùng đạt 100% | Ngừng trả lời tự động, chuyển sang nhân viên | Đạt |
| 5.3 | Mở chu kỳ thuê bao mới | Chu kỳ cũ đã hết hạn | Tạo chu kỳ mới, chỉ số dòng chảy về 0 | Đạt |
| 5.4 | Thống kê chủ đề hội thoại | Đủ số hội thoại tối thiểu | Gom cụm, đặt tên, ghi kỳ phân cụm | Đạt |
| 5.5 | Bỏ qua kỳ phân cụm | Chưa đủ hội thoại tối thiểu | Ghi trạng thái `SKIPPED` kèm lý do | Đạt |
| 5.6 | Nhật ký kiểm toán | Thao tác sửa dữ liệu | Ghi lại giá trị trước và sau | Đạt |

---

## 4.3.4 Kiểm thử cách ly giữa các doanh nghiệp

Phần kiểm thử này được tách thành một công việc riêng trong quy trình tích hợp liên tục,
không gộp chung với kiểm thử chức năng. Mục đích là khi đỏ thì nhìn tên công việc biết ngay đỏ ở
cách ly dữ liệu hay đỏ ở chức năng.

Trong tệp cấu hình quy trình có ghi một yêu cầu bắt buộc bằng lời: công việc này phải đỏ được. Cách kiểm chứng là cố tình làm hỏng một trường hợp rồi đẩy lên một nhánh nháp; nếu công
việc vẫn xanh thì nó không kiểm được gì và phải sửa lại. Một bộ kiểm thử không bao giờ đỏ được
là một bộ kiểm thử vô dụng, và nguy hiểm hơn là nó tạo cảm giác an toàn giả.

Các trường hợp chính được kiểm:

- Doanh nghiệp B truy vấn bảng liên hệ không thấy bất kỳ dòng nào của doanh nghiệp A.
- Khi không đặt biến phiên `app.tenant_id`, truy vấn trả về tập rỗng chứ không trả về toàn bộ.
- Khoá ngoại không vượt qua được chính sách bảo mật mức dòng.
- Tìm kiếm theo thẻ và theo từ khoá không lọt bản ghi của doanh nghiệp khác.
- Kỳ phân cụm chủ đề của doanh nghiệp A không hiện trong dữ liệu của doanh nghiệp B.

---

## 4.3.5 Đánh giá chất lượng mô hình trí tuệ nhân tạo

Khác với kiểm thử phần mềm thông thường — nơi kết quả là đúng hoặc sai — chất lượng của mô hình
phải đo bằng chỉ số thống kê trên một tập dữ liệu tách biệt.

### a) Bộ phân loại ý định

Tập kiểm thử gồm 200 câu do người gõ tay, 28–30 câu mỗi ý định, không trùng và không sinh ra
từ tập huấn luyện. Tập này được đóng băng và ghi mã băm SHA-256 vào sổ `artifacts/DATA_HASHES.txt`
để bảo đảm không ai sửa dữ liệu nhằm cải thiện điểm số.

![Hình 4.17. Ma trận nhầm lẫn của bộ phân loại ý định](router_branch_c_confusion_matrix.png)

Kết quả chi tiết đã trình bày ở Bảng 4.2 (mục 4.1.4): Macro-F1 0,712, khoảng tin cậy 95%
[0,6606 ; 0,7747], độ trễ p95 72,4 ms trên CPU hai luồng.

![Hình 4.18. Đường cong chọn ngưỡng bỏ phiếu trắng](uc025-ngay10-duong-cong-nguong.png)

Hình này cho thấy quan hệ đánh đổi giữa tỉ lệ bỏ phiếu trắng và độ chính xác trên phần còn lại.
Ngưỡng τ = 0,65 được chọn từ đường cong này, không phải chọn tuỳ ý.

### b) Hệ thống truy hồi tài liệu

**Hình 4.19 — Đánh giá hệ thống hỏi đáp tài liệu**
| | Tệp ảnh | Nội dung |
|---|---|---|
| (a) | `eval-ngay13-truy-hoi` | Chất lượng truy hồi theo cấu hình |
| (b) | `eval-ngay13-tu-choi` | Hành vi từ chối trả lời |
| (c) | `eval-ngay13-do-tre` | Phân bố độ trễ |

Kết quả số đã trình bày ở Bảng 4.3 (mục 4.1.5). Điểm cần nhắc lại: bản tìm kiếm lai thấp hơn bản
chỉ dùng vector 6,0 điểm recall@5, nhưng khoảng tin cậy 95% của hiệu số là [−13 ; +1] nên
chênh lệch chưa có ý nghĩa thống kê.

### c) Những gì chưa đo được

Phần này nêu thẳng để người đọc không hiểu nhầm phạm vi đã kiểm chứng.

- *Đồng thuận gán nhãn (Cohen's Kappa): chưa đo.* Phiếu gán nhãn mù đã chuẩn bị, cần người thứ
  hai hoàn tất. Chưa có chỉ số này thì chưa biết trần chất lượng của tập kiểm thử là bao nhiêu —
  nghĩa là chưa biết Macro-F1 0,712 còn cách trần bao xa.
- *Chất lượng cụm chủ đề: chưa đánh giá định lượng.* Cơ chế phân cụm đã có kiểm thử luồng
  (ngưỡng, nguồn vector, đặt tên, cô lập doanh nghiệp), nhưng chưa có đủ hội thoại thật để đánh
  giá cụm sinh ra có ý nghĩa nghiệp vụ hay không.
- *Kiểm thử tải: chưa thực hiện.* Dự án có thư mục `loadtest/` nhưng chưa chạy để lấy số.
  Toàn bộ số đo độ trễ trong báo cáo là đo một yêu cầu tại một thời điểm, không phải dưới tải.

---

## 4.3.6 Cổng chặn tự động

Ngoài bộ kiểm thử, quy trình tích hợp liên tục còn bốn cổng chặn đã mô tả ở Bảng 4.4 (mục
4.1.6). Điểm đáng nói về mặt kiểm thử là các cổng này kiểm những thứ mà bộ kiểm thử đơn vị không
kiểm được: thành phần của ảnh Docker, dung lượng ảnh, và sự tồn tại của một thư viện trong môi
trường chạy. Một bộ kiểm thử đơn vị chạy trong môi trường phát triển không thể biết ảnh đem
triển khai có gì trong đó.

Sự cố ngày 13/11/2026 đã chứng minh giá trị của chúng: thư viện `pymupdf` tự lên phiên bản mới và
kéo `onnxruntime` vào ảnh `ai-service`, làm ảnh phình từ 232 MB lên 1,3 GB. Không có dòng mã nào
thay đổi nên không bộ kiểm thử đơn vị nào phát hiện được; chỉ cổng chặn ở tầng ảnh mới bắt được.

Kết quả chạy lại hai cổng liên quan tới ảnh `ai-service` ngày 29/11/2026 như sau. Cổng thứ nhất
đạt: lệnh tìm `onnxruntime`, `torch`, `xgboost` trong ảnh trả về rỗng, xác nhận việc ghim
`pymupdf>=1.24,<2` đã bịt đúng đường rò. Cổng thứ hai chưa đạt: ảnh hiện nặng khoảng 1,05 GB
trong khi ngưỡng đặt ra là 400 MB. Phần lớn dung lượng đến từ các thư viện xử lý văn bản vốn đã
cồng kềnh — `scipy` 113 MB, `pymupdf` 65 MB, `scikit-learn` 51 MB, `numpy` 45 MB — chứ không
phải từ thư viện máy học. Hai cổng này kiểm hai điều khác nhau, và việc cổng thứ nhất xanh không
kéo theo cổng thứ hai xanh.

---

## 4.3.7 Kiểm thử Cổng Quản trị Nền tảng

Phần số liệu tổng hợp của Cổng Quản trị Nền tảng có một đặc điểm khiến nó dễ sai mà khó phát
hiện: toàn bộ chỉ số đều là kết quả của các câu truy vấn gộp xuyên doanh nghiệp, viết bằng JPQL.
Hibernate chỉ phân tích cú pháp những câu này lúc chạy, không phải lúc biên dịch, nên một tên
trường gõ sai hay một phép gộp trả về kiểu khác với kiểu đang ép vẫn qua được bước biên dịch rồi
mới nổ khi có người mở màn hình.

Bộ kiểm thử `AdminStatsServiceIntegrationTest` được viết để đóng khoảng trống đó. Bốn trường hợp
của nó gọi lần lượt bốn phương thức của lớp dịch vụ trên một PostgreSQL thật dựng bằng
Testcontainers, qua đó chạy hết mười câu truy vấn của lớp này. Ngoài việc bảo đảm các câu truy
vấn hợp lệ, bộ kiểm thử còn khoá lại hai tính chất của kết quả:

- Tổng số doanh nghiệp phải đúng bằng tổng các nhóm trạng thái cộng lại. Nếu về sau có thêm một
  trạng thái mới mà quên gộp vào, phép kiểm này đỏ ngay.
- Khi chưa có lượt xử lý nào, các chỉ số cần mẫu số — như độ trễ trung bình hay tỉ lệ từ chối —
  phải trả về giá trị rỗng chứ không phải số không. Đây chính là tính chất bảo đảm giao diện
  hiển thị "chưa đo được" thay vì trình bày một số không như thể đã đo.

---

> **Ghi chú khi biên tập.**
>
> 1. Cần chạy trọn bộ kiểm thử `ai-service` trên Linux và điền số thực tế vào mục 4.3.2 trước
>    khi nộp.
> 2. Tại thời điểm viết, quy trình tích hợp liên tục trên nhánh `develop` đang đỏ ở ba bước
>    (`ruff`, bộ kiểm thử `ai-service`, biên dịch `java-core` trên môi trường CI). Bộ kiểm thử
>    `java-core` chạy tại máy cho kết quả xanh hoàn toàn. Cần xử lý dứt điểm hoặc nêu rõ ở mục
>    Hạn chế (5.2) — không ghi "Đạt" cho hạng mục chưa chạy được.
> 3. Cổng chặn dung lượng ảnh (cổng 2) đang đỏ. Bảng 4.4 ở mục 4.1.6 đã ghi đúng trạng thái
>    này; không được ghi "Đạt" cho cả bốn cổng.
