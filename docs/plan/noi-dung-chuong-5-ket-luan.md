# CHƯƠNG 5: KẾT LUẬN

> Bản thảo nội dung chữ để chèn vào `NhomX_...docx`. Số liệu cập nhật ngày 29/11/2026.

---

## 5.1 Kết quả đạt được

Sau quá trình nghiên cứu, thiết kế và phát triển, đồ án đã xây dựng được một nền tảng chatbot
trí tuệ nhân tạo tích hợp vào hệ thống quản lý khách hàng, phục vụ nhiều doanh nghiệp dùng
chung. Phần dưới trình bày kết quả theo ba nhóm. Mỗi kết quả đều kèm một bằng chứng kiểm chứng
được — một con số đo lại được, một cơ chế tự động, hoặc một sự việc cụ thể đã xảy ra — thay vì
chỉ nêu tên tính năng.

### 5.1.1 Về kiến trúc và hệ thống nền

Hệ thống được xây dựng theo kiến trúc nhiều doanh nghiệp dùng chung, với việc cách ly dữ liệu
đặt ở tầng cơ sở dữ liệu. Toàn bộ gồm bốn mươi bảng và 529 cột, trong đó mọi bảng nghiệp vụ đều
bật chính sách bảo mật mức dòng. Cơ chế này được canh bằng một công việc kiểm thử riêng trong
quy trình tích hợp liên tục. Điểm đáng giá nhất của thiết kế nằm ở cách nó hỏng: khi lập trình
viên quên đặt biến phiên, truy vấn trả về rỗng chứ không trả về dữ liệu của mọi doanh nghiệp.
Cùng một sơ suất, nhưng hậu quả là "không thấy dữ liệu" thay vì "thấy dữ liệu của người khác".

Ranh giới giữa trí tuệ nhân tạo và nghiệp vụ được giữ bằng cơ chế tự động chứ không chỉ bằng
quy ước. Dịch vụ `ai-service` không có bất kỳ đường nào ghi thẳng vào bảng nghiệp vụ, bởi vai
trò `ai_app` không được cấp quyền `USAGE` trên lược đồ `engagement`. Hệ quả cụ thể của lựa chọn
này là bốn chỗ hai làn tham chiếu nhau đều không có khoá ngoại — một đánh đổi có ý thức, đã ghi
thành ADR-0002.

Về quy mô triển khai, hệ thống gồm mười tám vùng chứa khai báo trong hai tệp Compose, phủ đủ các
tầng: cổng vào, khám phá dịch vụ, nghiệp vụ, trí tuệ nhân tạo, suy luận, lưu trữ và quan sát.
Ba mươi lăm quyết định kiến trúc được ghi thành ADR có đánh số, mỗi quyết định nêu cả phương án
đã loại và lý do loại; nhờ vậy khi cần xem lại một lựa chọn, người đọc không phải đoán ý đồ của
người viết mã.

Chất lượng được bảo đảm bằng bộ kiểm thử 808 hàm trên ba mô-đun. Riêng `java-core` chạy 321
trường hợp, không có lỗi, không có trường hợp nào bị bỏ qua. Kiểm thử tích hợp dựng PostgreSQL
và Kafka thật bằng Testcontainers thay vì bản giả lập, vì cách ly dữ liệu là một tính năng của
PostgreSQL chứ không phải của mã ứng dụng.

Cuối cùng, bốn cổng chặn tự động được thiết kế để bắt đúng loại sai lầm mà đồ án này dễ mắc, chứ
không phải những phép kiểm chung chung. Giá trị của chúng đã được chứng minh bằng một sự việc
thật: ngày 13/11/2026, một thư viện xử lý tệp PDF tự lên phiên bản mới và kéo theo thư viện máy
học vào ảnh dịch vụ, mà không một dòng mã nào thay đổi. Không bộ kiểm thử đơn vị nào phát hiện
được sai lệch này; cổng chặn ở tầng ảnh bắt được trước khi nó đi vào bản phát hành.

### 5.1.2 Về giao diện người dùng

Khung chat nhúng hoạt động trên website bên thứ ba và có kiểm soát tên miền, nên đoạn mã nhúng
bị sao chép sang website khác sẽ không chạy. Khung chat cũng khôi phục được hội thoại cũ khi
khách tải lại trang, nhờ mã phiên lưu ở trình duyệt và gắn với doanh nghiệp.

Phía doanh nghiệp, màn hình làm việc cho nhân viên gồm hộp thư hợp nhất, danh bạ, quản lý lead
và phễu bán hàng dạng kéo thả, hỗ trợ hai chế độ sáng và tối.

Kết quả quan trọng nhất của nhóm này là chuỗi nối từ trò chuyện tới cơ hội bán hàng đã thông
suốt: khách trò chuyện với chatbot, chatbot không trả lời được thì chuyển sang người, khách để
lại thông tin, thông tin tự thành một liên hệ trong danh bạ, rồi nhân viên tạo lead giữ nguyên
liên kết về hội thoại gốc. Đây là mục tiêu trung tâm của đề tài, và nó hoạt động đầu-cuối chứ
không chỉ ở từng mảnh rời rạc.

### 5.1.3 Về trí tuệ nhân tạo

Bộ phân loại ý định ba tầng đạt Macro-F1 0,712 trên tập 200 câu người thật, với độ trễ p95 là
72,4 ms trên CPU hai luồng dùng mô hình lượng tử hoá 8 bit. Thiết kế ba tầng cho phép phần lớn
câu hỏi được xử lý mà không phải gọi mô hình ngôn ngữ, qua đó giữ được cả chi phí lẫn độ trễ.

Cơ chế bỏ phiếu trắng là điểm thiết kế đáng chú ý nhất: khi độ tự tin dưới ngưỡng 0,65, hệ thống
hỏi lại khách thay vì đoán. Số liệu ủng hộ lựa chọn này — trong nhóm bỏ phiếu trắng, nhãn mà mô
hình đoán chỉ đúng 52%, nghĩa là ép mô hình trả lời thì gần một nửa sẽ sai.

Hệ thống hỏi đáp tài liệu dùng tìm kiếm lai: làn vector và làn từ khoá chạy song song, hợp nhất
bằng Reciprocal Rank Fusion, có chặng xếp hạng lại đặt sau cờ tính năng. Bên cạnh đó, chức năng
thống kê chủ đề hội thoại gom các cuộc trò chuyện thành cụm và đặt tên tự động, giúp doanh
nghiệp biết khách hay hỏi gì mà không phải đọc từng hội thoại.

Một chi tiết về quyền riêng tư cũng đáng được ghi nhận: sự kiện số liệu phát lên Kafka chỉ mang
số token, chi phí và độ trễ, không chở nội dung chat. Nội dung trò chuyện là dữ liệu cá nhân
theo Nghị định 13, trong khi thông điệp trên Kafka được giữ lại bảy ngày và nhiều bộ tiêu thụ
cùng đọc được.

---

## 5.2 Hạn chế của đồ án

Phần này nêu thẳng những điểm chưa đạt. Một báo cáo chỉ liệt kê thành công thì không cho người
đọc biết hệ thống đã được kiểm chứng tới đâu, và chỗ nào còn là giả định.

**1. Chất lượng bộ phân loại ý định còn khiêm tốn.** Macro-F1 0,712 là mức trung bình, và tỉ lệ
bỏ phiếu trắng 39,5% nghĩa là gần bốn trên mười câu hỏi phải hỏi lại khách. Nguyên nhân chính là
tập huấn luyện được sinh bằng khuôn mẫu chứ không phải hội thoại thật, nên mô hình chưa gặp đủ
cách diễn đạt tự nhiên.

**2. Đồng thuận gán nhãn chưa đo.** Chưa tính được hệ số Cohen's Kappa nên chưa biết trần chất
lượng của tập kiểm thử. Nếu bản thân tập kiểm thử có nhãn không nhất quán thì Macro-F1 0,712 có
thể đã gần trần, mà cũng có thể còn xa — hiện chưa có cơ sở để kết luận.

**3. Tìm kiếm lai chưa chứng minh được là tốt hơn.** Trên bộ vàng hiện có, bản lai thấp hơn bản
chỉ dùng vector 6,0 điểm recall@5, tuy chênh lệch chưa có ý nghĩa thống kê. Nhóm giữ bản lai dựa
trên lập luận về câu không dấu, nhưng bộ vàng chỉ có 14% câu không dấu nên chưa kiểm chứng được
lập luận đó một cách thuyết phục.

**4. Quy trình tích hợp liên tục đang không xanh.** Tại thời điểm viết báo cáo, ba bước kiểm tra
tự động đang đỏ. Bộ kiểm thử `java-core` chạy tại máy cho kết quả xanh hoàn toàn, nhưng một cổng
chặn chỉ có giá trị khi nó thực sự chạy được: một cổng chặn đỏ kéo dài sẽ dần bị bỏ qua và mất
tác dụng.

**5. Ảnh `ai-service` vượt ngưỡng dung lượng đã đặt.** Cổng chặn thứ hai yêu cầu ảnh dưới
400 MB, nhưng ảnh hiện nặng khoảng 1,05 GB. Cần phân biệt rõ hai việc: ranh giới "không chứa thư
viện máy học" vẫn được giữ — lệnh kiểm tìm `onnxruntime`, `torch`, `xgboost` trả về rỗng — còn
dung lượng thì chưa tối ưu. Phần lớn dung lượng đến từ các thư viện xử lý văn bản (`scipy`
113 MB, `pymupdf` 65 MB, `scikit-learn` 51 MB, `numpy` 45 MB). Hướng xử lý là tách phần xử lý
tài liệu sang `ai-worker` để ảnh phục vụ request không phải mang theo chúng; việc này chưa làm.

**6. Chất lượng cụm chủ đề chưa đánh giá định lượng.** Cơ chế phân cụm đã có kiểm thử luồng
nhưng chưa có đủ hội thoại thật để biết các cụm sinh ra có ý nghĩa nghiệp vụ hay không.

**7. Chưa triển khai lên máy chủ thật và chưa đo tải.** Hệ thống mới chạy bằng Docker Compose
trên máy cá nhân. Mọi số đo độ trễ trong báo cáo là đo một yêu cầu tại một thời điểm, không phải
dưới tải đồng thời. Thư mục `loadtest/` đã có nhưng chưa chạy.

**8. Mới hỗ trợ một kênh trò chuyện.** Hiện chỉ có khung chat nhúng trên web; chưa tích hợp
Zalo OA hay Facebook Messenger, vốn là hai kênh phổ biến của doanh nghiệp Việt Nam. Màn quản lý
nhiều kênh đã dựng giao diện nhưng được ẩn khỏi thực đơn, vì lý do nêu ở mục 11.

**9. Danh mục gói dịch vụ chỉ xem được, không sửa được từ giao diện.** Màn "Gói dịch vụ" của
Cổng Quản trị Nền tảng trình bày giá và hạn mức của từng gói nhưng không có chức năng chỉnh sửa.

Đây không phải lỗi lập trình mà là hệ quả của một rào chắn đặt ra có chủ đích. Migration
`V111__grants_cho_crm_app.sql` thu hồi quyền `INSERT`, `UPDATE`, `DELETE` trên bảng
`platform.subscription_plans` khỏi vai trò chạy thật của ứng dụng, với lý do ghi ngay trong tệp:
*"Danh mục gói do quản trị nền tảng định nghĩa. Tenant chỉ được đọc."*

Vấn đề nằm ở chỗ dịch vụ `java-core` dùng chung một vai trò cơ sở dữ liệu cho mọi yêu cầu, nên ở
tầng cơ sở dữ liệu không phân biệt được đâu là quản trị nền tảng, đâu là nhân viên của một doanh
nghiệp. Nhóm chọn không nới quyền, vì làm vậy là gỡ đúng cái rào mà V111 dựng lên để bảo vệ danh
mục gói khỏi bị sửa từ phía doanh nghiệp.

Một bản trước của giao diện có nút "Chỉnh sửa" mở hộp thoại sửa giá và hạn mức. Nút đó chưa bao
giờ ghi được vào cơ sở dữ liệu; lỗi bị nuốt rồi màn hình vẫn báo "đã cập nhật" trên bản sao dữ
liệu trong bộ nhớ trình duyệt, tải lại trang là mất. Nhóm đã gỡ bỏ nút này thay vì để lại một
chức năng trông như chạy được. Hướng xử lý đã xác định nhưng chưa làm: viết một hàm
`SECURITY DEFINER` trong lược đồ `platform`, theo đúng khuôn mẫu đã dùng ở migration V118 và
V140, để mở một đường ghi hẹp và có kiểm soát mà vẫn giữ vai trò ứng dụng không có quyền ghi
trực tiếp.

**10. Dữ liệu mẫu của nền tảng chưa nhất quán giữa trạng thái doanh nghiệp và gói thuê bao.**
Truy vấn cơ sở dữ liệu ngày 29/11/2026 cho thấy cả mười doanh nghiệp đều mang trạng thái dùng
thử, trong khi năm trong số đó đã được gắn gói trả phí STARTER. Vì doanh thu định kỳ được định
nghĩa là tổng giá gói của những doanh nghiệp *đang hoạt động*, chỉ số này tính ra 0 đồng — đúng
theo định nghĩa nhưng không phản ánh được tình huống nghiệp vụ mà dữ liệu mẫu định mô tả. Cần
chọn một trong hai hướng trước khi bảo vệ: sửa dữ liệu mẫu cho nhất quán, hoặc lấy trạng thái
*thuê bao* làm nguồn sự thật thay cho trạng thái *doanh nghiệp*.

**11. Bốn màn giao diện đã hoàn thiện nhưng chưa có đường dẫn phía máy chủ tương ứng:** Bản
đặc tả hợp đồng `dashboard-api.yaml` đã khai báo đầy đủ và tầng giao diện gọi đúng địa chỉ, song
dịch vụ `java-core` chưa hiện thực các đường dẫn này; do cổng vào định tuyến toàn bộ tiền tố
`/api/v1/**` về `java-core` nên mọi lời gọi đều trả về mã lỗi 404.

| Màn giao diện | Đường dẫn chưa hiện thực | Nguyên nhân |
|---|---|---|
| Sổ đăng ký công cụ | `/api/v1/tools` | UC024 — loại khỏi phạm vi đề tài |
| Nhật ký gọi công cụ | `/api/v1/tool-calls` | UC021 — loại khỏi phạm vi đề tài |
| Máy chủ MCP | `/api/v1/mcp-servers` | UC028 — loại khỏi phạm vi đề tài |
| Tìm thử tri thức | `/api/v1/knowledge/search` | Thuộc phạm vi, chưa kịp hiện thực |

Ba màn đầu thuộc nhóm chức năng gọi công cụ bên ngoài theo giao thức Model Context Protocol.
Nhóm này được loại khỏi phạm vi ngay từ giai đoạn lập kế hoạch nhằm tập trung nguồn lực cho phần
hỏi đáp dựa trên tài liệu, và quyết định đó được giữ nguyên. Tuy vậy, nhánh ý định "gọi công cụ"
vẫn được duy trì trong bảy nhánh của bộ phân loại và chỉ định tuyến sang luồng chuyển giao cho
nhân viên, bởi việc loại bỏ hẳn nhánh này sẽ làm sai lệch toàn bộ số liệu thống kê theo nhánh xử lý.

Màn thứ tư là thiếu sót thực sự: chức năng cho phép quản trị viên nhập thử một câu hỏi rồi quan
sát những đoạn tài liệu mà hệ thống truy hồi được. Đây là công cụ hữu ích để doanh nghiệp tự
kiểm chứng chất lượng kho tri thức trước khi mở cho khách hàng, và vốn nằm trong phạm vi đề tài.

Toàn bộ bốn lối vào đã được gỡ khỏi thực đơn điều hướng. Việc giữ lại lối vào dẫn tới một màn
luôn báo lỗi sẽ khiến người dùng hiểu rằng hệ thống gặp sự cố, trong khi bản chất là nhóm chủ
động chưa hiện thực; phạm vi đã được cắt giảm thì giao diện cần phản ánh đúng điều đó. Các màn
vẫn được giữ trong mã nguồn, chỉ cần bổ sung đường dẫn phía máy chủ là có thể mở lại.

---

## 5.3 Hướng phát triển

**1. Thay tập huấn luyện bằng hội thoại thật đã gán nhãn.** Đây là việc có tác động lớn nhất tới
chất lượng. Khi hệ thống chạy thật một thời gian, các hội thoại đã được nhân viên xử lý chính là
nguồn dữ liệu có nhãn tự nhiên. Kỳ vọng kéo tỉ lệ bỏ phiếu trắng xuống đáng kể.

**2. Đo và công bố hệ số đồng thuận gán nhãn**, để mọi chỉ số chất lượng có một mốc so sánh đúng
nghĩa.

**3. Xây dựng bộ vàng phản ánh đúng tỉ lệ câu không dấu** rồi đánh giá lại tìm kiếm lai. Nếu bản
lai vẫn không hơn, chuyển hẳn sang bản chỉ dùng vector và ghi lại quyết định.

**4. Thu gọn ảnh `ai-service` xuống dưới ngưỡng 400 MB** bằng cách tách phần xử lý tài liệu sang
`ai-worker`. Ảnh phục vụ request khi đó không cần mang theo `scipy`, `pymupdf` và `scikit-learn`.

**5. Triển khai lên máy chủ thật, bật giám sát và đo dưới tải.** Hệ thống đã có Prometheus và
Grafana trong tệp Compose; việc còn lại là đưa lên môi trường thật và chạy kịch bản tải để biết
giới hạn chịu đựng.

**6. Mở rộng kênh trò chuyện** sang Zalo OA và Facebook Messenger. Mô hình dữ liệu đã chuẩn bị
sẵn cho việc này: bảng `engagement.channels` có cột `type` và bảng `channel_identities` tách
danh tính của khách trên từng kênh ra khỏi hồ sơ liên hệ.

**7. Cá nhân hoá câu trả lời theo lịch sử của khách.** Hiện chatbot trả lời dựa trên kho tài
liệu chung của doanh nghiệp. Bước tiếp theo là đưa thêm lịch sử mua hàng và lịch sử trao đổi của
chính khách đó vào ngữ cảnh, để câu trả lời sát với tình huống cụ thể.

**8. Bổ sung đánh giá nhóm cụm chủ đề** bằng khảo sát người dùng: cho nhân viên chấm xem tên cụm
do máy đặt có phản ánh đúng nội dung hay không.
