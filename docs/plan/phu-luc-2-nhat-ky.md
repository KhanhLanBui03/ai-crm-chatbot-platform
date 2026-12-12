# Phụ lục 2. Nhật ký thực hiện

Bảng dưới đây tổng hợp theo tuần từ lịch sử phiên bản của kho mã. Các tuần không có dòng nào là
tuần nhóm tạm dừng vì lịch học hoặc kỳ thi.

| Tuần | Công việc | Thành viên thực hiện | Mức độ hoàn thành | Ghi chú |
|---|---|---|---|---|
| Tuần 01 (18/08 – 22/08/2026) | Dựng cấu trúc kho mã, cấu hình Docker Compose và Kafka | Nguyễn Quốc Phúc | Hoàn thành | |
| | Đặc tả tác nhân và 42 use case của hệ thống | Nguyễn Quốc Phúc | Hoàn thành | Về sau thu gọn phạm vi |
| | Lược đồ ERD dẫn xuất từ đặc tả use case | Nguyễn Quốc Phúc | Hoàn thành | |
| | Khung web-dashboard: React 19, Vite, Tailwind, shadcn/ui | Nguyễn Quốc Phúc | Hoàn thành | |
| | Dựng 58 màn giao diện theo năm cụm chức năng | Nguyễn Quốc Phúc | Hoàn thành | Chạy trên dữ liệu giả lập |
| | Dựng cổng API và định tuyến ban đầu | Bùi Khánh Lân | Hoàn thành | |
| Tuần 02 (25/08 – 26/08/2026) | Lược đồ cơ sở dữ liệu hai làn, 19 migration, bật bảo mật mức dòng | Nguyễn Quốc Phúc | Hoàn thành | |
| | Rà soát truy vết use case, vá bốn chỗ lược đồ chưa phủ | Nguyễn Quốc Phúc | Hoàn thành | |
| | Thu gọn hợp đồng API và giao diện về đúng phạm vi use case | Nguyễn Quốc Phúc | Hoàn thành | 85 xuống 78 đường dẫn |
| Tuần 03 (07/09 – 20/09/2026) | Tái cấu trúc khối AI theo kiến trúc hai tầng | Nguyễn Quốc Phúc | Hoàn thành | |
| | Viết quy ước dự án, cổng chặn CI và sổ tay hợp đồng liên dịch vụ | Nguyễn Quốc Phúc | Hoàn thành | |
| | Chốt kế hoạch 21 ngày cho module AI, đưa đặc tả vào kho mã | Nguyễn Quốc Phúc | Hoàn thành | |
| Tuần 04 (21/09 – 27/09/2026) | Kiểm thử cách ly dữ liệu giữa doanh nghiệp trên PostgreSQL thật | Nguyễn Quốc Phúc | Hoàn thành | Tách thành công việc CI riêng |
| | Xuất mô hình nhúng bge-m3 sang ONNX, lượng tử hóa INT8 | Nguyễn Quốc Phúc | Hoàn thành | Huấn luyện trên Kaggle |
| | UC018 tải tài liệu tri thức: hạn mức, lưu kho S3, phát sự kiện | Nguyễn Quốc Phúc | Hoàn thành | |
| | UC019 nạp và lập chỉ mục: phân tích tệp, chia đoạn, nhúng theo lô | Nguyễn Quốc Phúc | Hoàn thành | |
| | Tiến trình nền tiêu thụ Kafka, hàng đợi lỗi, bộ quét việc kẹt | Nguyễn Quốc Phúc | Hoàn thành | |
| | Cổng quản trị nền tảng, hàm bảo mật cho xác thực, trang giới thiệu | Bùi Khánh Lân | Hoàn thành | |
| | Gửi thư điện tử qua SMTP cho luồng mời thành viên | Bùi Khánh Lân | Hoàn thành | |
| Tuần 05 (04/10 – 11/10/2026) | UC022 sinh 3.000 mẫu huấn luyện, khử trùng lặp, đo đồng thuận gán nhãn | Bùi Khánh Lân | Hoàn thành | |
| | UC022 huấn luyện hai nhánh mô hình, so sánh và chốt nhánh mang đi dùng | Bùi Khánh Lân | Hoàn thành | Xuất ONNX, đóng băng mã băm dữ liệu |
| | Bộ ba lớp bảo vệ bằng luật thuần Python và công cụ kiểm thử dòng lệnh | Bùi Khánh Lân | Hoàn thành | |
| | Nối tuyến chat qua lớp bảo vệ, phân loại và định tuyến bảy nhánh | Bùi Khánh Lân | Hoàn thành | |
| | Gỡ số liệu giả lập trong báo cáo router, viết lại kịch bản đọc nhãn thật | Bùi Khánh Lân | Hoàn thành | |
| | Tìm kiếm lai một câu SQL, hợp nhất thứ hạng RRF | Nguyễn Quốc Phúc | Hoàn thành | |
| | Dịch vụ nhúng chạy bge-m3 INT8 thật trong container | Nguyễn Quốc Phúc | Hoàn thành | |
| | Đóng băng bộ câu hỏi chuẩn v1, dựng bộ đo truy hồi | Nguyễn Quốc Phúc | Hoàn thành | |
| Tuần 06 (05/10 – 11/10/2026) | UC016 danh bạ, tìm không dấu, hồ sơ khách; UC017 ghi chú và thẻ | Bùi Khánh Lân | Hoàn thành | |
| | UC009 và UC010 khung chat nhúng, sinh mã nhúng, chặn tên miền lạ | Bùi Khánh Lân | Hoàn thành | |
| | UC012 và UC013 hộp thư hợp nhất và nhân viên trả lời | Bùi Khánh Lân | Hoàn thành | |
| | UC014 và UC015 chuyển giao và tự phân công | Bùi Khánh Lân | Hoàn thành | |
| | UC032 đến UC035 lead, deal theo phễu, hoạt động chăm sóc | Bùi Khánh Lân | Hoàn thành | |
| | Chặn giả mạo mã doanh nghiệp ở cổng vào | Bùi Khánh Lân | Hoàn thành | |
| | UC023 trả lời có trích dẫn qua mô hình ngôn ngữ, hậu kiểm, cầu dao | Nguyễn Quốc Phúc | Hoàn thành | |
| | UC025 từ chối bốn lý do, UC027 đánh giá câu trả lời | Nguyễn Quốc Phúc | Hoàn thành | |
| | UC020 quản lý kho tri thức, UC026 tóm tắt, UC041 xóa dữ liệu cá nhân | Nguyễn Quốc Phúc | Hoàn thành | |
| | Dịch vụ xếp hạng lại chạy ONNX INT8, đo chuẩn trên CPU | Nguyễn Quốc Phúc | Hoàn thành | |
| Tuần 07 (14/10 – 18/10/2026) | Chuyển bảy nhóm truy vấn từ SQL tay sang Entity JPA | Bùi Khánh Lân | Hoàn thành | Kiểm toán, ghi chú, thẻ, hoạt động, deal, lead, hộp thư |
| | Sửa giao diện quản trị theo bộ màu thương hiệu | Bùi Khánh Lân | Hoàn thành | |
| | Cổng xác suất theo ô thay cho ngưỡng cố định trên từng ý định | Nguyễn Quốc Phúc | Hoàn thành | |
| | Đo bù độ trễ router, chốt cấu hình vCPU cho các dịch vụ suy luận | Nguyễn Quốc Phúc | Hoàn thành | |
| | Kiểm thử bảo mật dữ liệu | Nguyễn Quốc Phúc | Hoàn thành | |
| Tuần 08 (24/10/2026) | Nối kho tri thức từ dashboard tới dịch vụ AI | Nguyễn Quốc Phúc | Hoàn thành | |
| Tuần 09 (07/11 – 08/11/2026) | UC040 nhật ký kiểm toán và màn cảnh báo an toàn nội dung | Bùi Khánh Lân | Hoàn thành | |
| | UC039 phát sự kiện mỗi lượt xử lý, tiêu thụ và dựng trang hiệu quả AI | Bùi Khánh Lân | Hoàn thành | |
| | UC038 thống kê chủ đề hội thoại, phân cụm hằng tuần | Bùi Khánh Lân | Hoàn thành | |
| | UC006 hạn mức đọc mốc thật, hết token thì ngừng trả lời tự động | Bùi Khánh Lân | Hoàn thành | |
| Tuần 10 (10/11 – 15/11/2026) | Mở chu kỳ thuê bao mới khi hết hạn | Bùi Khánh Lân | Hoàn thành | |
| | Ghim đuôi dòng cho tập dữ liệu đóng băng, sửa hai mã băm sai | Bùi Khánh Lân | Hoàn thành | |
| | Ghim phiên bản thư viện đọc PDF sau sự cố kéo theo thư viện máy học | Bùi Khánh Lân | Hoàn thành | Cổng chặn CI phát hiện |
| | Dịch vụ AI liệt kê lượt xử lý, lưu độ trễ từng chặng | Nguyễn Quốc Phúc | Hoàn thành | |
| | Giao diện đánh giá câu trả lời, đoạn trích nguồn cho nhân viên và khách | Nguyễn Quốc Phúc | Hoàn thành | |
| Tuần 11 (25/11/2026) | Rà soát và bổ sung cổng quản trị nền tảng, gỡ số liệu giả lập ở giao diện | Bùi Khánh Lân | Hoàn thành | |
| Tuần 12 (từ 26/11/2026) | Viết báo cáo, vẽ sơ đồ hoạt động và tuần tự cho các use case tiêu biểu | Bùi Khánh Lân; Nguyễn Quốc Phúc | Đang thực hiện | |
| | Triển khai lên máy chủ thật, kiểm thử tải | | Chưa thực hiện | Nêu ở mục Hạn chế |
