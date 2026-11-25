# CHƯƠNG 5: KẾT LUẬN

> Bản thảo nội dung chữ để chèn vào `NhomX_...docx`.

---

## 5.1 Kết quả đạt được

Sau quá trình nghiên cứu, thiết kế và phát triển, đồ án đã xây dựng được một nền tảng chatbot
trí tuệ nhân tạo tích hợp vào hệ thống quản lý khách hàng, cho nhiều doanh nghiệp dùng chung.
Phần dưới trình bày kết quả theo ba nhóm; mỗi kết quả đều kèm một bằng chứng kiểm chứng được,
thay vì chỉ nêu tính năng.

### 5.1.1 Về kiến trúc và hệ thống nền

**Kiến trúc nhiều doanh nghiệp dùng chung với cách ly ở tầng cơ sở dữ liệu.** Hệ thống gồm bốn
mươi bảng, 529 cột, mọi bảng nghiệp vụ đều bật chính sách bảo mật mức dòng. Cơ chế này được
canh bằng một công việc kiểm thử riêng trong quy trình tích hợp liên tục, và điểm quan trọng là
khi lập trình viên quên đặt biến phiên thì truy vấn trả về rỗng chứ không trả về dữ liệu của mọi
doanh nghiệp — hỏng thì hỏng an toàn.

**Ranh giới giữa trí tuệ nhân tạo và nghiệp vụ được giữ bằng cơ chế tự động, không chỉ bằng quy
ước.** Dịch vụ `ai-service` không có bất kỳ đường nào ghi thẳng vào bảng nghiệp vụ: vai trò
`ai_app` không được cấp quyền `USAGE` trên lược đồ `engagement`. Hệ quả cụ thể là bốn chỗ hai
làn tham chiếu nhau đều không có khoá ngoại — một đánh đổi có ý thức, đã ghi thành ADR-0002.

**Mười tám vùng chứa triển khai bằng hai tệp Compose**, phủ đủ các tầng: cổng vào, khám phá dịch
vụ, nghiệp vụ, trí tuệ nhân tạo, suy luận, lưu trữ và quan sát.

**Hai mươi tư quyết định kiến trúc được ghi thành ADR có đánh số**, mỗi quyết định nêu cả phương
án đã loại và lý do loại. Nhờ vậy khi cần xem lại một lựa chọn, người đọc không phải đoán ý đồ
của người viết mã.

**Bộ kiểm thử 785 hàm trên ba mô-đun.** Riêng `java-core` chạy 312 trường hợp, không có lỗi,
không có trường hợp bị bỏ qua. Kiểm thử tích hợp dựng PostgreSQL và Kafka thật bằng
Testcontainers thay vì bản giả lập.

**Bốn cổng chặn tự động nhắm đúng loại sai lầm mà đồ án này dễ mắc**, chứ không phải những phép
kiểm chung chung. Giá trị của chúng đã được chứng minh bằng một sự việc thật: ngày 13/11/2026,
một thư viện xử lý tệp PDF tự lên phiên bản mới và kéo theo thư viện máy học, làm ảnh dịch vụ
phình từ 232 MB lên 1,3 GB mà không một dòng mã nào thay đổi. Cổng chặn bắt được trước khi sai
lệch này đi vào bản phát hành.

### 5.1.2 Về giao diện người dùng

**Khung chat nhúng hoạt động trên website bên thứ ba**, có kiểm soát tên miền: đoạn mã nhúng bị
sao chép sang website khác sẽ không chạy. Khung chat khôi phục được hội thoại cũ khi khách tải
lại trang.

**Màn hình làm việc cho nhân viên** với hộp thư, danh bạ, quản lý lead và phễu bán hàng dạng kéo
thả, hỗ trợ hai chế độ sáng và tối.

**Chuỗi nối từ trò chuyện tới cơ hội bán hàng đã thông suốt**: khách trò chuyện với chatbot →
chatbot không trả lời được thì chuyển sang người → khách để lại thông tin → thông tin tự thành
một liên hệ trong danh bạ → nhân viên tạo lead giữ nguyên liên kết về hội thoại gốc. Đây là mục
tiêu trung tâm của đề tài, và nó hoạt động đầu-cuối chứ không chỉ ở từng mảnh rời.

### 5.1.3 Về trí tuệ nhân tạo

**Bộ phân loại ý định ba tầng** đạt Macro-F1 0,712 trên tập 200 câu người thật, độ trễ p95
72,4 ms trên CPU hai luồng với mô hình lượng tử hoá 8 bit. Thiết kế ba tầng cho phép phần lớn
câu hỏi được xử lý mà không phải gọi mô hình ngôn ngữ.

**Cơ chế bỏ phiếu trắng** là điểm thiết kế đáng chú ý nhất: khi độ tự tin dưới ngưỡng 0,65, hệ
thống hỏi lại khách thay vì đoán. Số liệu ủng hộ lựa chọn này — trong nhóm bỏ phiếu trắng, nhãn
mà mô hình đoán chỉ đúng 52%, nghĩa là ép mô hình trả lời thì gần một nửa sẽ sai.

**Hệ thống hỏi đáp tài liệu dùng tìm kiếm lai**: làn vector và làn từ khoá chạy song song, hợp
nhất bằng Reciprocal Rank Fusion, có chặng xếp hạng lại đặt sau cờ tính năng.

**Thống kê chủ đề hội thoại** gom các cuộc trò chuyện thành cụm và đặt tên tự động, giúp doanh
nghiệp biết khách hay hỏi gì mà không phải đọc từng hội thoại.

**Sự kiện số liệu không chở nội dung chat.** Thông điệp gửi qua Kafka chỉ mang số token, chi phí
và độ trễ; nội dung trò chuyện là dữ liệu cá nhân theo Nghị định 13 nên không được phát ra ngoài
phạm vi cần thiết.

---

## 5.2 Hạn chế của đồ án

Phần này nêu thẳng những điểm chưa đạt. Một báo cáo chỉ liệt kê thành công thì không cho biết hệ
thống đã được kiểm chứng tới đâu.

**1. Chất lượng bộ phân loại ý định còn khiêm tốn.** Macro-F1 0,712 là mức trung bình, và tỉ lệ
bỏ phiếu trắng 39,5% nghĩa là gần bốn trên mười câu hỏi phải hỏi lại khách. Nguyên nhân chính
là tập huấn luyện được sinh bằng khuôn mẫu chứ không phải hội thoại thật, nên mô hình chưa gặp
đủ cách diễn đạt tự nhiên.

**2. Đồng thuận gán nhãn chưa đo.** Chưa tính được hệ số Cohen's Kappa nên chưa biết trần chất
lượng của tập kiểm thử. Nếu bản thân tập kiểm thử có nhãn không nhất quán thì Macro-F1 0,712 có
thể đã gần trần, mà cũng có thể còn xa — hiện chưa có cơ sở để kết luận.

**3. Tìm kiếm lai chưa chứng minh được là tốt hơn.** Trên bộ vàng hiện có, bản lai thấp hơn bản
chỉ dùng vector 6,0 điểm recall@5, tuy chênh lệch chưa có ý nghĩa thống kê. Nhóm giữ bản lai dựa
trên lập luận về câu không dấu, nhưng bộ vàng chỉ có 14% câu không dấu nên chưa kiểm chứng được
lập luận đó một cách thuyết phục.

**4. Quy trình tích hợp liên tục đang không xanh.** Tại thời điểm viết báo cáo, ba bước kiểm tra
tự động đang đỏ. Bộ kiểm thử `java-core` chạy tại máy cho kết quả xanh hoàn toàn, nhưng một cổng
chặn chỉ có giá trị khi nó thực sự chạy được — một cổng chặn đỏ kéo dài sẽ dần bị bỏ qua và mất
tác dụng.

**5. Chất lượng cụm chủ đề chưa đánh giá định lượng.** Cơ chế phân cụm đã có kiểm thử luồng
nhưng chưa có đủ hội thoại thật để biết các cụm sinh ra có ý nghĩa nghiệp vụ hay không.

**6. Chưa triển khai lên máy chủ thật và chưa đo tải.** Hệ thống mới chạy bằng Docker Compose
trên máy cá nhân. Mọi số đo độ trễ trong báo cáo là đo một yêu cầu tại một thời điểm, không phải
dưới tải đồng thời. Thư mục `loadtest/` đã có nhưng chưa chạy.

**7. Mới hỗ trợ một kênh trò chuyện.** Hiện chỉ có khung chat nhúng trên web; chưa tích hợp
Zalo OA hay Facebook Messenger, vốn là hai kênh phổ biến của doanh nghiệp Việt Nam.

---

## 5.3 Hướng phát triển

**1. Thay tập huấn luyện bằng hội thoại thật đã gán nhãn.** Đây là việc có tác động lớn nhất tới
chất lượng. Khi hệ thống chạy thật một thời gian, các hội thoại đã được nhân viên xử lý chính là
nguồn dữ liệu có nhãn tự nhiên. Kỳ vọng kéo tỉ lệ bỏ phiếu trắng xuống đáng kể.

**2. Đo và công bố hệ số đồng thuận gán nhãn**, để mọi chỉ số chất lượng có một mốc so sánh
đúng nghĩa.

**3. Xây dựng bộ vàng phản ánh đúng tỉ lệ câu không dấu** rồi đánh giá lại tìm kiếm lai. Nếu bản
lai vẫn không hơn, chuyển hẳn sang bản chỉ dùng vector và ghi lại quyết định.

**4. Triển khai lên máy chủ thật, bật giám sát và đo dưới tải.** Hệ thống đã có Prometheus và
Grafana trong tệp Compose; việc còn lại là đưa lên môi trường thật và chạy kịch bản tải để biết
giới hạn chịu đựng.

**5. Mở rộng kênh trò chuyện** sang Zalo OA và Facebook Messenger. Mô hình dữ liệu đã chuẩn bị
sẵn cho việc này: bảng `engagement.channels` có cột `type` và bảng `channel_identities` tách
danh tính của khách trên từng kênh ra khỏi hồ sơ liên hệ.

**6. Cá nhân hoá câu trả lời theo lịch sử của khách.** Hiện chatbot trả lời dựa trên kho tài
liệu chung của doanh nghiệp. Bước tiếp theo là đưa thêm lịch sử mua hàng và lịch sử trao đổi của
chính khách đó vào ngữ cảnh, để câu trả lời sát với tình huống cụ thể.

**7. Bổ sung đánh giá nhóm cụm chủ đề** bằng khảo sát người dùng: cho nhân viên chấm xem tên cụm
do máy đặt có phản ánh đúng nội dung hay không.
