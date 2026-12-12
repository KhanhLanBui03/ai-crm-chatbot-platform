# Phương pháp thực hiện

## Nghiên cứu tài liệu và tìm hiểu các giải pháp hiện có

Yêu cầu của đề tài hình thành từ hai nguồn: tài liệu kỹ thuật và sản phẩm thương mại đang có
trên thị trường. Nhóm không thực hiện khảo sát thực địa hay phỏng vấn doanh nghiệp, nên mọi yêu
cầu trong Chương 3 đều truy được về một trong hai nguồn này chứ không dựa trên số liệu khảo sát.

Về tài liệu kỹ thuật, nhóm đọc các công bố gốc của những kỹ thuật được dùng — sinh câu trả lời có
tăng cường truy hồi, hợp nhất thứ hạng nghịch đảo, chỉ mục đồ thị cho tìm kiếm vector gần đúng,
lượng tử hóa số nguyên 8 bit — cùng tài liệu chính thức của PostgreSQL, pgvector, Spring Boot và
FastAPI. Những tài liệu này quyết định cách hiện thực, không chỉ để trích dẫn cho đủ.

Về sản phẩm thương mại, nhóm tìm hiểu các nền tảng chăm sóc khách hàng đã đưa tác tử AI vào sản
phẩm qua tài liệu công khai của chính nhà cung cấp. Quá trình này cho ra bốn điểm còn để ngỏ, và
bốn điểm đó trở thành bốn yêu cầu cốt lõi của đề tài: cơ chế kiểm soát độ chính xác của câu trả
lời, cách giảm chi phí khi không phải lượt nào cũng cần gọi mô hình ngôn ngữ lớn, cách cô lập dữ
liệu trên nền tảng nhiều doanh nghiệp dùng chung, và việc công bố số liệu định lượng kèm phương
pháp đo. Kết quả đối chiếu chi tiết trình bày ở mục 4.4.

## Phân tích và thiết kế hệ thống

Hệ thống được phân tích theo hướng đối tượng và mô hình hóa bằng UML. Mỗi chức năng được viết
thành một đặc tả use case gồm mục đích, tác nhân, điều kiện trước và sau, luồng sự kiện chính và
luồng phụ; các use case tiêu biểu có thêm sơ đồ hoạt động và sơ đồ tuần tự. Mô hình dữ liệu được
dựng từ chính các đặc tả này thay vì thiết kế trước rồi gán chức năng vào sau.

Giao tiếp giữa các dịch vụ làm theo lối hợp đồng trước. Đặc tả OpenAPI hoặc tên chủ đề sự kiện
được chốt trước khi viết mã, nên hai thành viên hiện thực song song được mà không phải chờ nhau.

Mỗi quyết định kỹ thuật có phương án thay thế đáng cân nhắc đều được ghi thành một văn bản riêng
đánh số, nêu bối cảnh, phương án đã chọn, phương án đã loại và lý do loại. Nhờ vậy khi cần xem
lại một lựa chọn, người đọc không phải suy đoán ý đồ của người viết mã.

## Phát triển phần mềm

Nhóm áp dụng quy trình linh hoạt rút gọn cho quy mô hai người: chia việc theo tuần, mỗi tuần chốt
một kết quả chạy được thay vì một phần việc dở dang. Hai thành viên chia việc theo làn chức năng
chứ không theo tầng kỹ thuật, nên ít đụng nhau trong cùng một tệp.

Mã nguồn quản lý bằng Git trên một kho chung. Mọi thay đổi vào nhánh chính đều đi qua pull
request và phải vượt qua các cổng kiểm tra tự động trên GitHub Actions: biên dịch, chạy toàn bộ
kiểm thử, dựng ảnh container và soi bên trong ảnh. Bộ kiểm thử cách ly dữ liệu giữa các doanh
nghiệp được tách thành một công việc riêng để khi đỏ thì nhìn tên là biết đỏ ở đâu.

Kiểm thử tích hợp chạy trên cơ sở dữ liệu và hàng đợi thật dựng trong vùng chứa, không dùng bản
giả lập. Lý do và cái giá phải trả cho lựa chọn này trình bày ở mục 4.3.1.

## Nghiên cứu và thực nghiệm phần trí tuệ nhân tạo

Phần nghiên cứu và phần chạy thật được tách bạch. Việc huấn luyện và thử nghiệm mô hình diễn ra
trong notebook trên môi trường có GPU; mô hình sau đó được xuất sang định dạng trung lập và lượng
tử hóa trước khi đưa về chạy trên CPU trong container. Ảnh container phục vụ yêu cầu thật không
được phép chứa thư viện huấn luyện, và điều này được canh bằng một cổng chặn tự động thay vì bằng
quy ước giữa hai người.

Việc đánh giá chất lượng tuân theo ba nguyên tắc. Thứ nhất, tập dữ liệu dùng để đo phải tách hoàn
toàn khỏi tập dùng để huấn luyện, và phải do người gõ tay chứ không sinh bằng khuôn mẫu. Thứ hai,
tập đo được đóng băng kèm mã băm ghi vào sổ riêng, để không ai sửa dữ liệu nhằm cải thiện điểm
số. Thứ ba, mỗi chỉ số công bố đều kèm khoảng tin cậy tính bằng phương pháp bootstrap và một lệnh
để chạy lại phép đo.

Nguyên tắc cuối cùng, áp dụng cho toàn bộ báo cáo: chỉ số nào chưa chạy đo thì ghi rõ là chưa đo,
không ước lượng và không điền số thay. Vì vậy báo cáo có những chỗ để trống — hiệu năng dưới tải,
hệ số đồng thuận gán nhãn — và những chỗ ghi nhận kết quả đi ngược kỳ vọng ban đầu thay vì chỉnh
tham số cho tới khi bảng số đẹp lên.
