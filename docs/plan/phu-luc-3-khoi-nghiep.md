# Phụ lục 3. Kế hoạch khởi nghiệp

**Dự án:** Nền tảng Chatbot AI Chăm sóc Khách hàng tích hợp CRM cho doanh nghiệp vừa và nhỏ

**Nhà sáng lập:** Bùi Khánh Lân, Nguyễn Quốc Phúc

*Các con số về giá gói, hạn mức và chỉ số kỹ thuật trong phụ lục này lấy từ hệ thống đã dựng. Các con số về số lượng khách hàng, doanh thu và vốn là ước tính, có ghi rõ giả định ngay bên dưới mỗi bảng.*

---

## 1. Tóm tắt dự án

Sản phẩm là một nền tảng cho thuê theo tháng, giúp doanh nghiệp vừa và nhỏ gắn một trợ lý trả lời
tự động lên website của mình mà không cần lập trình viên. Doanh nghiệp tải tài liệu của chính
mình lên — bảng giá, chính sách bảo hành, hướng dẫn sử dụng — rồi chép một đoạn mã ngắn dán vào
website. Từ đó khách ghé trang có một khung chat trả lời được các câu hỏi thường gặp, dẫn nguồn
rõ ràng, và tự chuyển cho nhân viên khi gặp việc vượt khả năng.

Điểm khác biệt nằm ở chỗ trợ lý không nói chuyện suông. Mỗi câu trả lời đều kèm trích dẫn về đoạn
tài liệu đã dùng, nên doanh nghiệp kiểm chứng được. Khi kho tài liệu không đủ căn cứ, hệ thống nói
thẳng là không có thông tin rồi chuyển cho người, thay vì đoán bừa. Và mỗi khách có nhu cầu mua
được ghi thẳng thành một cơ hội bán hàng trong phần quản lý khách hàng, giữ nguyên liên kết về
cuộc trò chuyện gốc — đây là chỗ sản phẩm khác với một chatbot rời.

Thị trường nhắm tới là doanh nghiệp vừa và nhỏ tại Việt Nam có bán hàng qua website và không có
đội công nghệ thông tin riêng.

---

## 2. Phân tích thị trường và vấn đề

### 2.1. Vấn đề của khách hàng mục tiêu

**Khách nhắn tin ngoài giờ thì không ai trả lời.** Doanh nghiệp nhỏ thường chỉ có một hoặc hai
người phụ trách chăm sóc khách hàng. Tin nhắn đến lúc tối hoặc cuối tuần nằm chờ tới hôm sau, và
phần lớn khách không chờ tới lúc đó.

**Phần lớn câu hỏi là lặp lại.** Giá bao nhiêu, bảo hành mấy tháng, giao hàng mấy ngày, đổi trả
thế nào. Nhân viên trả lời đi trả lời lại những câu giống nhau, mất thời gian cho việc đáng lẽ
máy làm được.

**Chatbot theo kịch bản không giải quyết được.** Các công cụ chatbot phổ thông chạy theo kịch bản
cố định dạng bấm nút. Khách hỏi lệch khỏi kịch bản là bế tắc, và doanh nghiệp phải tự dựng cây
kịch bản — việc này tốn công không kém trả lời tay.

**Dùng mô hình ngôn ngữ thẳng thì nguy hiểm.** Nối thẳng một mô hình ngôn ngữ lớn vào khung chat
thì nó trả lời trôi chảy nhưng có thể bịa ra chính sách bảo hành không tồn tại. Một câu trả lời
sai về giá hay về bảo hành đủ để thành khiếu nại.

**Cuộc trò chuyện không biến thành khách hàng.** Khách hỏi xong rồi thôi. Thông tin nằm trong
khung chat, không ai chuyển sang danh sách khách hàng tiềm năng, nên bộ phận bán hàng không biết
mà theo.

### 2.2. Lợi thế cạnh tranh

**Trả lời bám vào tài liệu của chính doanh nghiệp, có trích dẫn.** Hệ thống tìm các đoạn tài liệu
liên quan trước, rồi mới để mô hình ngôn ngữ viết câu trả lời dựa trên đúng các đoạn đó, và bắt
buộc ghi số hiệu đoạn đã dùng. Sau khi sinh xong còn một bước hậu kiểm đối chiếu mọi trích dẫn có
thật sự thuộc các đoạn đã truy hồi hay không.

**Biết nói không biết.** Khi kho tài liệu không có đoạn nào đủ liên quan, hoặc câu trả lời không
bám được vào nguồn, hệ thống từ chối kèm lý do thay vì đoán. Mỗi lần từ chối được gom thành danh
sách khoảng trống tri thức, chỉ ra doanh nghiệp đang thiếu tài liệu gì.

**Chi phí vận hành thấp nhờ không gọi mô hình ngôn ngữ cho mọi tin nhắn.** Mỗi tin nhắn đi qua
một bộ phân loại ý định chạy trên CPU trước, mất vài chục mili-giây và không tốn phí theo lượt.
Chỉ những tin nhắn thật sự cần tra cứu tài liệu mới gọi tới mô hình ngôn ngữ. Đây là ràng buộc
được đặt ngay từ đầu chứ không phải tối ưu về sau.

**Cách ly dữ liệu đặt ở tầng cơ sở dữ liệu.** Nền tảng cho nhiều doanh nghiệp dùng chung, và dữ
liệu được ngăn ở tầng cơ sở dữ liệu chứ không chỉ ở tầng ứng dụng. Khi lập trình viên viết thiếu
điều kiện lọc, truy vấn trả về rỗng chứ không trả về dữ liệu của doanh nghiệp khác.

**Nối thẳng vào quản lý khách hàng.** Khách để lại thông tin trong khung chat thì tự thành một
liên hệ trong danh bạ; nhân viên tạo cơ hội bán hàng ngay trong hộp thư, giữ nguyên đường dẫn
ngược về cuộc trò chuyện. Đây là phần các công cụ chatbot thuần không có.

---

## 3. Mô hình kinh doanh

Sản phẩm bán theo mô hình phần mềm dịch vụ, thu phí thuê bao theo tháng cho từng doanh nghiệp.
Đây là mô hình giữa doanh nghiệp với doanh nghiệp, không bán cho người dùng cá nhân.

### 3.1. Bảng giá và hạn mức

Bốn gói dưới đây là bảng giá đã cài đặt trong hệ thống.

| Gói | Giá mỗi tháng | Hội thoại | Token AI | Người dùng | Tài liệu | Kênh | Lưu trữ |
|---|---|---|---|---|---|---|---|
| Dùng thử 14 ngày | 0 đ | 200 | 500.000 | 3 | 20 | 1 | 100 MB |
| Khởi đầu | 490.000 đ | 2.000 | 5.000.000 | 5 | 100 | 2 | 500 MB |
| Tăng trưởng | 1.490.000 đ | 8.000 | 20.000.000 | 15 | 500 | 3 | 2 GB |
| Chuyên nghiệp | 3.990.000 đ | 30.000 | 80.000.000 | 50 | 2.000 | 3 | 10 GB |

Gói dùng thử là cửa vào: doanh nghiệp tự đăng ký, tải tài liệu lên và nhúng khung chat trong vòng
một buổi, không cần gặp người bán. Hết mười bốn ngày thì chọn gói trả phí hoặc dừng.

Hạn mức được đếm thật trong hệ thống. Khi mức dùng chạm 80%, doanh nghiệp nhận cảnh báo; chạm
100% thì trợ lý ngừng trả lời tự động và chuyển toàn bộ hội thoại cho nhân viên, thay vì âm thầm
phát sinh thêm chi phí. Cách này bảo vệ cả hai phía: khách hàng không bị hóa đơn bất ngờ, nền
tảng không bị lỗ vì một doanh nghiệp dùng vượt mức.

### 3.2. Cơ cấu chi phí

Chi phí biến đổi của nền tảng gồm ba khoản: phí gọi mô hình ngôn ngữ tính theo token, phí máy chủ
chạy các dịch vụ suy luận trên CPU, và phí lưu trữ tài liệu. Trong đó chỉ khoản đầu tăng theo
lượng dùng một cách đáng kể.

Đây là lý do chỉ tiêu "ít nhất 55% số lượt hội thoại hoàn tất mà không gọi mô hình ngôn ngữ"
được đặt thành một chỉ số nghiệm thu kỹ thuật chứ không phải một mong muốn. Mỗi phần trăm lượt
hội thoại xử lý được bằng luật hoặc bằng mô hình chạy trên CPU là một phần trăm chi phí biến đổi
được cắt đi. Bộ phân loại ý định chạy trên CPU mất khoảng 72 mili-giây cho một câu và không tốn
phí theo lượt, trong khi một lần gọi mô hình ngôn ngữ mất khoảng 2,5 giây và tính tiền theo số
token.

Các dịch vụ suy luận chạy trên CPU thường, không cần máy có GPU. Mô hình được lượng tử hóa xuống
số nguyên 8 bit trước khi đưa vào chạy, nhỏ đi khoảng bốn lần so với bản gốc.

### 3.3. Nguồn doanh thu mở rộng

Ngoài phí thuê bao, hai hướng doanh thu khác được tính tới trong giai đoạn sau: gói triển khai
trọn gói cho doanh nghiệp muốn được dựng sẵn kho tri thức từ tài liệu có sẵn, và chia sẻ doanh
thu với các đơn vị thiết kế website giới thiệu khách.

---

## 4. Chiến lược đưa sản phẩm ra thị trường

### Giai đoạn 1 (tháng 1 – 3): nhóm khách hẹp, có sẵn tài liệu

Nhắm vào các doanh nghiệp có kho tài liệu rõ ràng sẵn, vì đó là điều kiện để trợ lý trả lời được
ngay: cửa hàng điện máy và thiết bị gia dụng, đơn vị phân phối có bảng giá và chính sách bảo hành
thành văn, trung tâm đào tạo có khung chương trình và học phí.

Cách tiếp cận là mời dùng thử miễn phí mười bốn ngày, đi kèm một buổi hướng dẫn tải tài liệu lên.
Mục tiêu giai đoạn này không phải doanh thu mà là lượng hội thoại thật — hệ thống cần hội thoại
thật để cải thiện bộ phân loại ý định, vốn đang huấn luyện trên dữ liệu sinh theo khuôn mẫu.

### Giai đoạn 2 (tháng 4 – 6): mở thêm kênh và đi qua đối tác

Bổ sung hai kênh phổ biến nhất tại Việt Nam là Zalo Official Account và Facebook Messenger. Mô
hình dữ liệu đã chuẩn bị sẵn cho việc này, phần còn lại là viết lớp kết nối cho từng kênh.

Song song, hợp tác với các đơn vị thiết kế website và đơn vị làm quảng cáo số — đây là nhóm đang
tiếp xúc sẵn với đúng tập khách hàng mục tiêu và có thể giới thiệu sản phẩm như một phần của gói
dịch vụ họ bán.

### Giai đoạn 3 (tháng 7 – 12): gói lớn và tích hợp

Tập trung vào gói Chuyên nghiệp cho doanh nghiệp nhiều nhân viên chăm sóc khách hàng, kèm mở giao
diện lập trình cho phép nối sản phẩm vào hệ thống quản lý khách hàng hoặc phần mềm bán hàng mà
doanh nghiệp đang dùng.

---

## 5. Kế hoạch tài chính và gọi vốn

### 5.1. Dự báo doanh thu năm đầu

| Mốc | Khởi đầu | Tăng trưởng | Chuyên nghiệp | Doanh thu định kỳ mỗi tháng | Doanh thu quy năm |
|---|---|---|---|---|---|
| Hết quý 2 | 7 | 4 | 1 | 13.380.000 đ | 160.560.000 đ |
| Hết quý 3 | 15 | 7 | 3 | 29.750.000 đ | 357.000.000 đ |
| Hết quý 4 | 24 | 12 | 4 | 45.600.000 đ | 547.200.000 đ |

*Giả định dùng để tính: cơ cấu gói xấp xỉ 60% Khởi đầu, 30% Tăng trưởng, 10% Chuyên nghiệp; mỗi
doanh nghiệp trả đủ tháng; chưa trừ tỉ lệ rời bỏ. Doanh thu định kỳ mỗi tháng tính bằng số doanh
nghiệp mỗi gói nhân giá gói đó. Doanh thu quy năm lấy doanh thu định kỳ tháng nhân mười hai, tức
là mức doanh thu một năm nếu giữ nguyên tập khách tại mốc đó, không phải doanh thu thực thu trong
năm. Đây là ước tính, chưa có số liệu bán hàng thật để kiểm chứng.*

### 5.2. Vòng gọi vốn hạt giống

Mục tiêu gọi **1,2 tỉ đồng** cho mười tám tháng vận hành, đổi lấy phần vốn góp thương lượng trong
khoảng 15 – 20%.

Số tiền này tính đủ cho hai việc: nuôi đội kỹ thuật tối thiểu trong thời gian chưa hòa vốn, và
trả chi phí mô hình ngôn ngữ trong giai đoạn khách dùng thử — giai đoạn tốn chi phí biến đổi mà
chưa thu được tiền.

| Khoản | Tỉ lệ | Dùng vào việc |
|---|---|---|
| Nhân sự kỹ thuật | 35% | Bổ sung một kỹ sư backend và một kỹ sư dữ liệu |
| Hạ tầng và chi phí mô hình | 25% | Máy chủ, phí gọi mô hình ngôn ngữ, lưu trữ, giám sát |
| Bán hàng và tiếp thị | 30% | Tiếp cận khách hàng đầu tiên, nội dung, chi phí đối tác giới thiệu |
| Pháp lý và tuân thủ | 10% | Thành lập doanh nghiệp, rà soát tuân thủ Nghị định 13/2023/NĐ-CP |

*Giả định dùng để tính: lương kỹ sư và chi phí hạ tầng theo mặt bằng thị trường tại thời điểm
viết; chi phí mô hình ngôn ngữ phụ thuộc đơn giá của nhà cung cấp và tỉ lệ lượt phải gọi mô hình.
Chưa đàm phán với nhà đầu tư nào, nên mức định giá và tỉ lệ vốn góp là đề xuất ban đầu.*

### 5.3. Rủi ro đã nhận diện

**Đơn giá mô hình ngôn ngữ thay đổi.** Chi phí biến đổi lớn nhất nằm ngoài tầm kiểm soát của
nhóm. Cách giảm phụ thuộc là nâng tỉ lệ lượt xử lý không cần gọi mô hình, và giữ lớp gọi mô hình
trung lập để đổi nhà cung cấp mà không phải sửa nhiều.

**Chất lượng phụ thuộc vào tài liệu của khách hàng.** Doanh nghiệp không có tài liệu thành văn
thì trợ lý không có gì để bám vào. Vì vậy giai đoạn đầu chọn đúng nhóm khách đã có sẵn tài liệu,
và tính tới gói dịch vụ dựng kho tri thức cho nhóm chưa có.

**Đối thủ lớn có thể bổ sung tính năng tương tự.** Các nền tảng chăm sóc khách hàng quốc tế có
nguồn lực lớn hơn nhiều. Chỗ đứng của sản phẩm là mức giá phù hợp với doanh nghiệp nhỏ Việt Nam,
xử lý tốt tiếng Việt kể cả khi gõ không dấu, và tuân thủ quy định về dữ liệu cá nhân trong nước.

---

## 6. Kết luận

Sản phẩm giải quyết một việc cụ thể và đo được: giảm số câu hỏi lặp lại mà nhân viên phải trả lời
tay, đồng thời không để cuộc trò chuyện trôi đi mà không ghi lại thành cơ hội bán hàng. Hai thứ
làm nên khác biệt là câu trả lời có trích dẫn kiểm chứng được và cơ chế từ chối khi không đủ căn
cứ — đây là điều kiện để doanh nghiệp dám để trợ lý tự nói chuyện với khách của mình.

Phần kỹ thuật đã chạy được đầu cuối trên môi trường phát triển. Việc còn lại trước khi thương mại
hóa là đưa hệ thống lên hạ tầng thật, bổ sung hai kênh Zalo và Messenger, và thu đủ hội thoại
thật để nâng chất lượng bộ phân loại ý định.
