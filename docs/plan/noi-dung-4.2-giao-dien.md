# 4.2 Giao diện và chức năng người dùng

> Bản thảo nội dung chữ để chèn vào `NhomX_...docx`.
> Ảnh chụp màn hình lấy từ `docs/report/`, chụp trên hệ thống chạy thật với dữ liệu thật.

Hệ thống có hai giao diện tách biệt, phục vụ hai nhóm người dùng khác nhau.

Khung chat nhúng (`web-widget`) là thứ khách hàng cuối nhìn thấy. Nó được nhúng vào website
của doanh nghiệp bằng một đoạn mã ngắn, không yêu cầu khách đăng nhập hay cài đặt gì.

Màn hình làm việc (`web-dashboard`) là nơi nhân viên của doanh nghiệp theo dõi hội thoại,
chăm sóc khách và quản lý cơ hội bán hàng. Giao diện xây bằng React và Vite (ADR-0008), có hai
chế độ sáng và tối.

Mục này trình bày giao diện theo hành trình sử dụng — từ lúc khách gặp chatbot, qua lúc nhân
viên tiếp nhận, tới lúc quản lý xem số liệu — chứ không liệt kê theo màn hình, vì cách sắp xếp
theo hành trình cho thấy rõ hơn các màn hình nối vào nhau như thế nào.

---

## 4.2.1 Khung chat nhúng trên website khách hàng

**Hình 4.10 — Khung chat nhúng**
| | Tệp ảnh | Nội dung |
|---|---|---|
| (a) | `scr018-cau-hinh-widget` | Doanh nghiệp tuỳ biến màu sắc và lời chào |
| (b) | `scr018-ma-nhung-that` | Đoạn mã nhúng do hệ thống sinh ra |
| (c) | `scr018-thu-chatbot` | Thử trò chuyện ngay trong trang cấu hình |
| (d) | `scr-widget-chat-ai` | Khách hỏi, chatbot trả lời |
| (e) | `scr-widget-khoi-phuc-lich-su` | Tải lại trang vẫn giữ nguyên hội thoại |
| (f) | `scr-widget-chan-ten-mien-la` | Nhúng ở tên miền chưa đăng ký thì không hiện |

Doanh nghiệp tự cấu hình khung chat trong màn hình quản trị: chọn màu chủ đạo, đặt lời chào,
rồi lấy đoạn mã nhúng dán vào website của mình. Toàn bộ quá trình không cần lập trình viên.

Ảnh (e) minh hoạ một chi tiết nhỏ nhưng ảnh hưởng lớn tới trải nghiệm: khi khách tải lại trang
hoặc quay lại sau đó, hội thoại cũ được khôi phục thay vì bắt đầu lại từ đầu. Mã phiên được lưu
ở trình duyệt của khách và gắn với doanh nghiệp, nên khách không phải kể lại câu chuyện.

Ảnh (f) đáng được giải thích riêng, vì nhìn qua dễ tưởng là lỗi hiển thị. Đây thực chất là
kiểm soát truy cập ở phía khách: mỗi khung chat chỉ hoạt động trên những tên miền mà doanh
nghiệp đã đăng ký. Nếu ai đó sao chép đoạn mã nhúng sang website khác, máy chủ trả về mã lỗi 403
và khung chat tự gỡ khỏi trang. Nếu không có cơ chế này, bất kỳ ai xem mã nguồn trang web cũng
có thể dùng chatbot của doanh nghiệp khác và tiêu hết hạn mức của họ.

---

## 4.2.2 Chuyển cho nhân viên và để lại thông tin

**Hình 4.11 — Chuyển tiếp và thu thập thông tin liên hệ**
| | Tệp ảnh | Nội dung |
|---|---|---|
| (a) | `scr-widget-chuyen-nhan-vien` | Khách yêu cầu gặp người thật |
| (b) | `scr-widget-de-lai-thong-tin` | Ô nhập thông tin liên hệ tự bật lên |
| (c) | `scr-widget-da-ghi-nhan-thong-tin` | Xác nhận đã nhận thông tin |
| (d) | `scr-widget-nhan-tin-nhan-vien` | Nhân viên trả lời, khách thấy ngay trong khung chat |
| (e) | `scr-widget-khach-moi-trong-danh-ba` | Khách tự động trở thành một liên hệ trong danh bạ |

Đây là mạch quan trọng nhất của đề tài, vì nó là chỗ chatbot nối vào hệ thống quản lý khách hàng.

Khi chatbot không trả lời được, hoặc khi khách chủ động yêu cầu, hội thoại được chuyển sang nhân
viên. Đúng lúc đó — không sớm hơn — hệ thống bật ô mời khách để lại tên và số điện thoại. Thời
điểm này được chọn có chủ ý: hỏi thông tin ngay khi khách vừa mở khung chat thì phần lớn sẽ bỏ
đi, còn hỏi lúc khách đã cần tới người thật thì tỉ lệ đồng ý cao hơn nhiều.

Ảnh (e) là kết quả: thông tin khách để lại không nằm yên trong khung chat mà tự động trở thành
một liên hệ trong danh bạ, kèm theo toàn bộ lịch sử trò chuyện. Nhân viên không phải gõ lại gì.

---

## 4.2.3 Hộp thư của nhân viên

**Hình 4.12 — Hộp thư và xử lý hội thoại**
| | Tệp ảnh | Nội dung |
|---|---|---|
| (a) | `scr019-hop-thu-sang` | Hộp thư, chế độ sáng |
| (b) | `scr019-hop-thu-toi` | Hộp thư, chế độ tối |
| (c) | `scr019-hop-thu-cho-nhan-vien` | Hàng chờ các hội thoại cần người xử lý |
| (d) | `scr020-nhan-vien-tra-loi` | Nhân viên trả lời trực tiếp |
| (e) | `scr020-ai-tu-choi-tra-loi` | Đánh dấu lượt chatbot từ chối trả lời |
| (f) | `scr020-da-dong` | Hội thoại đã đóng |
| (g) | `scr020-tao-lead-tu-hop-thu` | Tạo cơ hội bán hàng ngay từ hộp thư |

Hộp thư là màn hình nhân viên dùng nhiều nhất trong ngày, nên được thiết kế để xử lý được nhiều
hội thoại mà không phải chuyển trang. Danh sách bên trái, nội dung ở giữa, thông tin khách bên
phải.

Ảnh (e) cho thấy hệ thống đánh dấu rõ những lượt chatbot từ chối trả lời, thay vì giấu đi.
Nhân viên nhìn vào biết ngay chỗ nào chatbot đã bó tay để vào xử lý, còn người quản lý thì có
dữ liệu để biết kho tri thức đang thiếu gì.

Ảnh (g) minh hoạ việc tạo cơ hội bán hàng ngay trong hộp thư. Nhân viên đang đọc hội thoại, thấy
khách có ý định mua, bấm một nút là có một lead gắn sẵn với hội thoại đó — không phải mở sang
màn hình khác rồi gõ lại thông tin.

---

## 4.2.4 Chuyển giao và phân công

**Hình 4.13 — Giao việc giữa các nhân viên**
| | Tệp ảnh | Nội dung |
|---|---|---|
| (a) | `scr021-giao-cho` | Giao hội thoại cho một nhân viên cụ thể |
| (b) | `scr021-tu-giao-cho-lan` | Hệ thống tự phân công theo quy tắc |
| (c) | `scr021-tra-ve-hang-cho` | Trả hội thoại về hàng chờ chung |
| (d) | `scr021-qua-han-canh-bao` | Cảnh báo hội thoại quá hạn chưa phản hồi |

Ảnh (d) là cơ chế bảo vệ chất lượng dịch vụ: khi một hội thoại đã được giao nhưng quá thời hạn
mà chưa có phản hồi, hệ thống bật cảnh báo. Không có cơ chế này, một hội thoại bị giao nhầm cho
người đang nghỉ phép sẽ nằm im vô thời hạn mà không ai biết.

---

## 4.2.5 Khách hàng, danh bạ, thẻ và ghi chú

**Hình 4.14 — Quản lý liên hệ**
| | Tệp ảnh | Nội dung |
|---|---|---|
| (a) | `scr026-danh-ba` | Danh bạ liên hệ |
| (b) | `scr024-ho-so-khach` | Hồ sơ một khách hàng |
| (c) | `scr026-tim-khong-dau` | Tìm kiếm không dấu |
| (d) | `scr027-canh-bao-trung` | Cảnh báo trùng khi tạo khách mới |
| (e) | `scr028-tong-quan-the` | Quản lý hệ thống thẻ phân loại |
| (f) | `scr026-gan-the-hang-loat` | Gắn thẻ cho nhiều liên hệ cùng lúc |
| (g) | `scr028-ghi-chu` | Ghi chú nội bộ về khách, có thể ghim |

Ảnh (c) đáng một đoạn riêng vì nó giải quyết một vấn đề đặc thù của tiếng Việt. Nhân viên gõ
`giao hang` thì hệ thống vẫn tìm ra `giao hàng`. Việc này không xử lý ở tầng ứng dụng bằng cách
bỏ dấu rồi so chuỗi, mà làm ở tầng cơ sở dữ liệu: mỗi bảng có một cột bỏ dấu được sinh tự động từ cột gốc, và chỉ mục toàn văn đặt trên cột đó. Nhờ vậy việc tìm kiếm vẫn nhanh khi dữ
liệu lớn, và không có nguy cơ cột bỏ dấu lệch với cột gốc.

Ảnh (d) là cảnh báo trùng lặp. Khi nhân viên tạo một liên hệ mới mà số điện thoại hoặc thư điện
tử đã tồn tại, hệ thống cảnh báo trước khi lưu. Danh bạ trùng lặp là vấn đề kinh điển của các hệ
thống quản lý khách hàng, và chi phí dọn dẹp về sau lớn hơn nhiều so với chi phí chặn từ đầu.

---

## 4.2.6 Lead, giao dịch và phễu bán hàng

**Hình 4.15 — Từ hội thoại tới cơ hội bán hàng**
| | Tệp ảnh | Nội dung |
|---|---|---|
| (a) | `scr042-lead-tu-hoi-thoai` | Lead sinh ra từ hội thoại chatbot |
| (b) | `scr041-danh-sach-lead` | Danh sách lead |
| (c) | `scr042-chi-tiet-lead-quan-tri` | Chi tiết một lead |
| (d) | `scr042-loai-lead-6-ly-do` | Loại lead, buộc chọn một trong sáu lý do |
| (e) | `scr042-chuyen-lead-thanh-deal` | Chuyển lead thành giao dịch |
| (f) | `scr044-bang-pheu` | Phễu bán hàng dạng bảng kéo thả |
| (g) | `scr044-keo-vao-thua-chon-ly-do` | Kéo vào cột "thua" thì buộc chọn lý do |
| (h) | `scr045-chi-tiet-deal-lich-su` | Lịch sử chuyển giai đoạn của giao dịch |
| (i) | `scr047-viec-cua-toi` | Danh sách việc của nhân viên |

Ảnh (a) là ảnh quan trọng nhất trong toàn mục này: một lead được tạo ra từ hội thoại với
chatbot, giữ nguyên liên kết ngược về cuộc trò chuyện gốc. Người bán hàng mở lead ra là đọc
được khách đã hỏi gì, chatbot đã trả lời gì, và vì sao hội thoại này được đánh giá là có tiềm
năng.

Ảnh (d) và (g) thể hiện cùng một nguyên tắc thiết kế: bắt buộc ghi lý do khi kết thúc tiêu cực. Loại một lead hay đánh dấu một giao dịch là thua đều phải chọn lý do từ danh sách định
sẵn. Nếu để trường này tuỳ chọn, phần lớn sẽ bỏ trống, và sau sáu tháng doanh nghiệp có một kho
dữ liệu thất bại mà không rút ra được bài học nào.

Ảnh (h) cho thấy lịch sử chuyển giai đoạn kèm thời gian nằm ở mỗi giai đoạn. Đây là dữ liệu thô
để phân tích chỗ nghẽn của quy trình bán hàng.

---

## 4.2.7 Màn hình quản trị và phân tích

**Hình 4.16 — Theo dõi và quản trị**
| | Tệp ảnh | Nội dung |
|---|---|---|
| (a) | `scr051-hieu-qua-ai` | Hiệu quả tác tử AI |
| (b) | `scr052-chu-de-hoi-thoai` | Thống kê chủ đề hội thoại |
| (c) | `scr052-chu-de-cum-bo-qua` | Kỳ phân cụm bị bỏ qua vì chưa đủ hội thoại |
| (d) | `scr055-canh-bao-an-toan` | Nhật ký cảnh báo an toàn nội dung |
| (e) | `scr014-han-muc-su-dung` | Hạn mức sử dụng theo gói thuê bao |
| (f) | `scr015-muc-su-dung-theo-kenh` | Mức sử dụng theo kênh |
| (g) | `scr054-nhat-ky-kiem-toan` | Nhật ký kiểm toán |

Ảnh (c) minh hoạ một hành vi có chủ ý chứ không phải lỗi: khi số hội thoại trong kỳ chưa đạt
ngưỡng tối thiểu, hệ thống bỏ qua kỳ phân cụm và ghi rõ lý do, thay vì cố gom cụm trên quá ít
dữ liệu rồi đưa ra những "chủ đề" vô nghĩa. Ngưỡng này cấu hình được cho từng doanh nghiệp.

Ảnh (e) và (f) là màn hình hạn mức. Mỗi gói thuê bao có hạn mức về số hội thoại, số token, số
tài liệu và dung lượng lưu trữ. Khi mức dùng chạm 80%, hệ thống cảnh báo; khi chạm 100%, chatbot
ngừng trả lời tự động và chuyển toàn bộ hội thoại sang nhân viên thay vì âm thầm phát sinh thêm
chi phí.

---

## 4.2.8 Cổng Quản trị Nền tảng

Bảy mục trên đều là giao diện của nhân viên của một doanh nghiệp: họ chỉ thấy dữ liệu của chính
doanh nghiệp mình. Nhưng một nền tảng cho nhiều doanh nghiệp dùng chung còn cần một lớp nữa —
nơi người vận hành nền tảng nhìn được toàn cảnh.

Hệ thống phân biệt hai phạm vi tài khoản ngay trong bảng `platform.users`:

| Phạm vi | Thấy được gì | Đăng nhập vào |
|---|---|---|
| `TENANT` | Chỉ dữ liệu của doanh nghiệp mình | Bảy mục trên |
| `PLATFORM` | Toàn bộ doanh nghiệp trên nền tảng | Cổng Quản trị Nền tảng |

Cổng này gồm năm màn, đặt dưới đường dẫn `/admin/**`.

**Hình 4.17 — Cổng Quản trị Nền tảng**
| | Tệp ảnh | Nội dung |
|---|---|---|
| (a) | `scr060-admin-tong-quan` | Tổng quan: số doanh nghiệp, doanh thu định kỳ, phân bổ theo gói |
| (b) | `scr061-admin-doanh-nghiep` | Danh sách doanh nghiệp, lọc theo trạng thái và gói |
| (c) | `scr062-admin-dinh-chi` | Đình chỉ một doanh nghiệp, bắt buộc nhập lý do |
| (d) | `scr063-admin-goi-dich-vu` | Danh mục gói dịch vụ và hạn mức từng gói |
| (e) | `scr064-admin-tai-nguyen-ai` | Mức tiêu thụ token của từng doanh nghiệp |
| (f) | `scr065-admin-phan-tich` | Phân tích chuyên sâu xuyên doanh nghiệp |

Ảnh (c) thể hiện một nguyên tắc đã gặp ở mục 4.2.6: bắt buộc ghi lý do khi làm điều tiêu cực.
Đình chỉ một doanh nghiệp là cắt dịch vụ của toàn bộ nhân viên họ, nên thao tác này không cho
bấm nếu chưa điền lý do, và lý do được lưu vào cột `tenants.suspended_reason` để tra lại về sau.

Màn (d) chỉ cho xem, không cho sửa. Đây không phải thiếu sót mà là hệ quả của một rào chắn đặt
ra có chủ đích ở tầng cơ sở dữ liệu; lý do và hướng xử lý trình bày ở mục Hạn chế (5.2).

### Một bài học thiết kế rút ra từ chính cổng này

Phần này được giữ lại trong báo cáo vì nó minh hoạ một dạng lỗi khó thấy hơn lỗi chạy sai, và
cách xử lý nó cho thấy rõ quan điểm kỹ thuật của nhóm.

Khi rà soát, bốn trong năm màn của cổng quản trị đang hiển thị số liệu bịa sẵn trong mã nguồn mà
nhìn vào không thể phân biệt với số thật. Nguyên nhân nằm ở tầng gọi giao diện lập trình: mỗi
lời gọi được bọc trong một khối bắt lỗi âm thầm rơi về bộ dữ liệu mẫu khi máy chủ không trả lời.

```
try  { return await goiMayChu() }
catch { return DU_LIEU_MAU }        // hỏng mà vẫn hiện số đẹp
```

Điều làm cho sai sót này nguy hiểm là nó không để lại dấu vết nào trên màn hình. Một màn hình
trắng hay một thông báo lỗi thì ai nhìn cũng biết là hỏng; còn một bảng số đầy đủ, định dạng đẹp,
có cả biểu đồ tăng trưởng thì không ai nghi ngờ. Rà ngược vào mã nguồn mới thấy bốn đường dẫn
máy chủ tương ứng khi đó chưa hề được viết — màn nào cũng "chạy" nhưng không màn nào nói thật.

Nhóm xử lý theo hai bước. Bước một là bổ sung phần còn thiếu ở máy chủ: lớp `AdminStatsService`
tính toàn bộ chỉ số từ các bảng thật (`platform.tenants`, `tenant_subscriptions`,
`subscription_plans`, `usage_records` và `analytics.metrics_daily`), kèm một bộ kiểm thử tích
hợp chạy trên PostgreSQL thật để khoá lại hành vi. Bước hai là gỡ bỏ toàn bộ khối bắt lỗi âm
thầm ở giao diện; nay khi máy chủ có sự cố, màn hình hiện trạng thái "Không tải được dữ liệu"
kèm nút thử lại.

Một quy ước được áp dụng xuyên suốt cổng này cũng đáng nhắc tới: các chỉ số chưa đủ dữ liệu để
tính — chẳng hạn độ trễ trung bình khi chưa có lượt xử lý nào — được trả về giá trị rỗng và hiển
thị bằng một dấu gạch ngang, chứ không quy về số không. Khoảng cách giữa "bằng không" và "chưa
đo được" là khoảng cách giữa một kết luận và một chỗ trống, và báo cáo không nên xoá nhoà nó.

Bài học rút ra, viết lại thành một câu: một màn hình hỏng mà báo lỗi thì an toàn hơn một màn
hình hỏng mà vẫn đẹp.

### Số liệu thực đo và một điểm cần xử lý trước khi bảo vệ

Truy vấn trực tiếp cơ sở dữ liệu đang chạy ngày 29/11/2026 cho kết quả sau: nền tảng có **10
doanh nghiệp**, trong đó **cả 10 đều ở trạng thái dùng thử**, không doanh nghiệp nào ở trạng
thái hoạt động hay bị đình chỉ. Có 15 bản ghi thuê bao chưa huỷ, gồm 5 bản ghi gắn gói STARTER
và 10 bản ghi gắn gói dùng thử.

Vì doanh thu định kỳ được định nghĩa là tổng giá gói của những doanh nghiệp *đang hoạt động*,
trên tập dữ liệu hiện tại chỉ số này bằng **0 đồng**. Con số đó đúng theo định nghĩa, nhưng nó
phơi ra một điểm không nhất quán trong dữ liệu mẫu: năm doanh nghiệp đã được gắn gói trả phí
trong khi bản thân doanh nghiệp vẫn mang trạng thái dùng thử. Hai trường này mô tả hai việc khác
nhau — một bên là tình trạng tài khoản, một bên là gói đang áp dụng — và dữ liệu mẫu hiện để
chúng lệch nhau.

Đây là chỗ cần xử lý trước khi bảo vệ, và có hai hướng. Hướng thứ nhất là sửa dữ liệu mẫu cho
nhất quán, tức chuyển trạng thái của năm doanh nghiệp đã mua gói sang hoạt động. Hướng thứ hai
là xem lại chính định nghĩa, lấy trạng thái *thuê bao* làm nguồn sự thật thay vì trạng thái
*doanh nghiệp*. Báo cáo ghi nhận cả hai hướng thay vì chọn bừa một con số đẹp hơn để trình bày.

---

> **Ghi chú khi biên tập.** Thư mục `docs/report/` còn 72 ảnh chụp màn hình; mục này chọn 46 ảnh
> tiêu biểu. Các ảnh chưa dùng (`scr003-dang-nhap`, `scr018-chua-co-widget`,
> `scr027-tao-khach`, `scr028-*` còn lại, `scr042-*` còn lại, `scr043-*`, `scr044-*` còn lại,
> `scr047-ghi-hoat-dong-dat-nhac`, `scr054-nhat-ky-tim-kiem`, `scr-widget-ket-thuc`,
> `scr-widget-nhung-that-qua-gateway`, `scr-widget-tu-giao-nhan-vien`,
> `scr-ho-so-khach-hoat-dong-auto`) có thể đưa vào phụ lục nếu cần.
>
> **Ba ảnh còn thiếu, nên chụp bổ sung:** bảng theo dõi Grafana, bảng đăng ký dịch vụ của Eureka,
> và màn hình nạp tài liệu vào kho tri thức (UC018/UC020).
