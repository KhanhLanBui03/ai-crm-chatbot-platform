# 4.4 So sánh với các giải pháp hiện hành

Mục này đối chiếu sản phẩm của đề tài với ba giải pháp đang có trên thị trường: Zendesk và
Intercom là hai nền tảng chăm sóc khách hàng quốc tế đã đưa tác tử AI vào sản phẩm, còn Subiz là
một nền tảng trò chuyện trực tuyến của Việt Nam.

Cần nói rõ phạm vi của phép so sánh này trước khi đọc bảng. Đề tài là một hệ thống mẫu do hai
sinh viên làm trong một học kỳ, còn ba sản phẩm kia là phần mềm thương mại có đội ngũ hàng trăm
người và nhiều năm vận hành. So sánh để định vị xem đề tài đứng ở đâu và khác ở chỗ nào, không
nhằm kết luận bên nào hơn. Thông tin về ba sản phẩm lấy từ tài liệu công khai của chính nhà cung
cấp, tra cứu ngày 02/12/2026; chỗ nào không tìm được mô tả công khai thì ghi rõ là không tìm
thấy, chứ không suy ra là sản phẩm đó không có.

**Bảng 4.11 — Đối chiếu đề tài với ba giải pháp hiện hành**

| Tiêu chí | Đề tài | Zendesk | Intercom Fin | Subiz |
|---|---|---|---|---|
| Cách tính phí | Thuê bao tháng cố định, bốn gói từ 0 đến 3.990.000 đ | Tính theo lượt tác tử tự giải quyết | Tính theo kết quả, 0,99 USD mỗi kết quả | Không công bố giá, phải liên hệ báo giá |
| Khả năng dự toán chi phí | Biết trước trần chi phí mỗi tháng theo gói | Chi phí biến thiên theo lượng hội thoại | Chi phí biến thiên theo lượng hội thoại | Không đánh giá được |
| Đơn vị tiền tệ | Đồng Việt Nam | Đô la Mỹ | Đô la Mỹ | Không tìm thấy |
| Trả lời kèm trích dẫn nguồn | Có, bắt buộc, kèm bước hậu kiểm đối chiếu trích dẫn với đoạn đã truy hồi | Không tìm thấy mô tả công khai về cơ chế | Có, chèn liên kết nguồn ngay trong câu trả lời | Không tìm thấy mô tả công khai |
| Từ chối khi không đủ căn cứ | Có, phân bốn lý do và gom thành danh sách khoảng trống tri thức | Không tìm thấy mô tả công khai về cơ chế | Có, báo không tìm được câu trả lời rồi chuyển cho nhân viên | Không tìm thấy mô tả công khai |
| Công bố chỉ số chất lượng kèm cách đo | Có: Macro-F1, recall@5, độ trễ phân vị 95, kèm tập kiểm thử đóng băng và lệnh tái lập | Không tìm thấy số liệu công khai kèm phương pháp đo | Có nêu tỉ lệ sai lệch dưới 1% trong trang hỏi đáp của hãng, không kèm phương pháp đo | Không tìm thấy |
| Nơi đặt dữ liệu | Tự triển khai, đặt máy chủ trong nước được | Hạ tầng của nhà cung cấp | Hạ tầng của nhà cung cấp | Hạ tầng của nhà cung cấp trong nước |
| Quản lý lead và phễu bán hàng trong cùng sản phẩm | Có, lead giữ liên kết ngược về hội thoại gốc | Có, qua sản phẩm và tích hợp riêng | Có, qua sản phẩm và tích hợp riêng | Có chức năng quản lý khách hàng |

## Những điểm đề tài không bằng

Phải nói trước phần này để phép so sánh không một chiều.

Ba sản phẩm thương mại đều hỗ trợ nhiều kênh — thư điện tử, mạng xã hội, điện thoại — trong khi
đề tài mới có một kênh là khung chat nhúng trên web. Chúng cũng đã vận hành trên hạ tầng thật ở
quy mô lớn, có cam kết mức dịch vụ và đội hỗ trợ, còn đề tài mới chạy trên máy cá nhân bằng
Docker Compose và chưa đo hiệu năng dưới tải. Về chất lượng trả lời, Intercom công bố tỉ lệ sai
lệch dưới 1%, trong khi bộ phân loại ý định của đề tài mới đạt Macro-F1 0,712 — mức còn khiêm
tốn, và nguyên nhân đã nêu ở mục 4.1.4.

## Những điểm đề tài có khác biệt

**Cách tính phí phù hợp với doanh nghiệp nhỏ.** Hai nền tảng quốc tế tính tiền theo từng lượt tác
tử giải quyết được. Cách này công bằng với doanh nghiệp lớn nhưng khó dự toán với doanh nghiệp
nhỏ: tháng nào đông khách thì hóa đơn tăng theo, và chủ doanh nghiệp không biết trước mình sẽ
trả bao nhiêu. Đề tài chọn hướng ngược lại — thuê bao tháng cố định, có hạn mức rõ ràng, chạm
hạn mức thì trợ lý ngừng trả lời tự động và chuyển cho nhân viên thay vì phát sinh thêm tiền.
Mức giá cũng niêm yết bằng đồng Việt Nam thay vì đô la Mỹ.

**Tự chủ nơi đặt dữ liệu.** Ba sản phẩm kia đều chạy trên hạ tầng của nhà cung cấp. Đề tài là hệ
thống tự triển khai, nên doanh nghiệp đặt máy chủ ở đâu là quyền của doanh nghiệp — điều này đáng
kể với các đơn vị cần giữ dữ liệu khách hàng trong nước theo Nghị định 13/2023/NĐ-CP.

**Minh bạch về cách đo chất lượng.** Đây là khoảng trống mà nhóm nhận thấy ngay từ đầu khi tìm
hiểu các sản phẩm thương mại: rất khó tìm được số liệu định lượng kèm phương pháp đo. Intercom có
nêu một con số nhưng không nói đo trên tập dữ liệu nào. Đề tài công bố cả chỉ số, tập kiểm thử đã
đóng băng kèm mã băm, và lệnh để chạy lại phép đo — người đọc kiểm chứng được thay vì phải tin.

**Xử lý tiếng Việt không dấu ở tầng cơ sở dữ liệu.** Khách Việt Nam nhắn tin thường gõ không dấu.
Đề tài giải quyết bằng một cột bỏ dấu sinh tự động và chỉ mục toàn văn đặt trên cột đó, nên tìm
kiếm vẫn nhanh khi dữ liệu lớn. Không tìm thấy mô tả công khai về cách ba sản phẩm kia xử lý
trường hợp này.

## Định vị của đề tài

Tổng lại, đề tài không cạnh tranh với Zendesk hay Intercom ở độ chín của sản phẩm. Chỗ đứng của
nó là nhóm doanh nghiệp vừa và nhỏ Việt Nam cần chi phí dự toán được, cần giữ dữ liệu trong nước,
và cần một trợ lý trả lời bám vào tài liệu của chính mình. Giá trị học thuật của đề tài nằm ở chỗ
công bố đầy đủ cách đo và kết quả đo — kể cả những kết quả đi ngược kỳ vọng ban đầu, như trường
hợp tìm kiếm lai ở mục 4.1.5.
