# Phụ lục 1. Kế hoạch thực hiện đề tài

Đề tài do hai thành viên thực hiện, không có người đóng vai quản lý riêng, nên nhóm chọn một quy
trình gọn: chia việc theo tuần, mỗi tuần chốt một kết quả chạy được, và để máy canh phần chất
lượng thay cho họp hành.

Công việc được chia theo làn thay vì theo tầng. Nguyễn Quốc Phúc nhận làn tri thức và truy hồi —
nạp tài liệu, tìm kiếm lai, sinh câu trả lời có trích dẫn, cơ chế từ chối, tầng suy luận chạy trên
CPU. Bùi Khánh Lân nhận làn hội thoại và nghiệp vụ — khung chat nhúng, hộp thư, chuyển giao, danh
bạ, lead và phễu bán hàng, hạn mức thuê bao, báo cáo. Cách chia này làm hai người ít đụng nhau
trong cùng một tệp, đổi lại phải có hợp đồng rõ ở chỗ hai làn gặp nhau.

Vì vậy nhóm làm theo lối hợp đồng trước. Mỗi khi hai làn cần gọi nhau, bên gọi và bên nhận chốt
đặc tả OpenAPI hoặc tên chủ đề Kafka trước, rồi mỗi người tự dựng phần của mình dựa trên bản đặc
tả đó. Nhờ vậy hai người làm song song được mà không phải chờ nhau chạy xong.

Mỗi quyết định kỹ thuật có tranh cãi đều được ghi lại thành một văn bản riêng đánh số (ADR), nêu
cả phương án đã loại và lý do loại. Đến khi viết báo cáo, những văn bản này trở thành nguồn để
giải thích vì sao hệ thống làm theo cách đang làm, thay vì phải nhớ lại.

Phần kiểm soát chất lượng giao hẳn cho quy trình tích hợp liên tục trên GitHub Actions. Mỗi lần
đẩy mã, hệ thống tự biên dịch, chạy toàn bộ kiểm thử, dựng ảnh container rồi soi bên trong ảnh
xem có thư viện nào không được phép lọt vào hay không. Bộ kiểm thử cách ly dữ liệu giữa các doanh
nghiệp chạy thành một công việc riêng để khi đỏ thì nhìn tên là biết đỏ ở đâu. Nhánh `develop`
chỉ nhận thay đổi qua pull request, và mỗi pull request phải xanh hết các cổng chặn mới được gộp.

Toàn bộ quá trình chia làm ba chặng. Chặng một dựng nền: cấu trúc kho mã, lược đồ cơ sở dữ liệu
hai làn, cơ chế cách ly dữ liệu, hợp đồng liên dịch vụ và bộ khung giao diện. Chặng hai dựng
đường đi của một lượt chat cho chạy trọn từ khung chat của khách tới bảng số liệu — gồm nạp tài
liệu, phân loại ý định, truy hồi, sinh câu trả lời, từ chối và chuyển giao. Chặng ba mở rộng sang
nghiệp vụ bán hàng, báo cáo và cổng quản trị nền tảng, đồng thời đo lại các chỉ số nghiệm thu.

Môi trường làm việc gồm Docker Compose để dựng toàn bộ hệ thống trên máy cá nhân, GitHub cho mã
nguồn và quy trình tự động, cùng Kaggle cho phần huấn luyện mô hình cần GPU. Phần huấn luyện và
phần chạy thật được tách bạch: mô hình huấn luyện trên GPU, xuất sang định dạng ONNX rồi mới đưa
về chạy trên CPU trong container.
