# TÓM TẮT KHÓA LUẬN

Khách hàng của doanh nghiệp vừa và nhỏ tại Việt Nam liên hệ qua nhiều kênh và mong được trả lời
ngay, trong khi đội chăm sóc khách hàng thường chỉ có một đến hai người. Phần lớn câu hỏi lại
lặp lại: giá bán, chính sách bảo hành, thời gian giao hàng. Các công cụ chatbot theo kịch bản
bấm nút không xử lý được câu hỏi lệch kịch bản, còn nối thẳng một mô hình ngôn ngữ lớn vào khung
chat thì có nguy cơ bịa ra chính sách không tồn tại. Thêm vào đó, cuộc trò chuyện thường kết thúc
mà không để lại gì trong hệ thống quản lý khách hàng. Đề tài xây dựng một nền tảng chatbot trí
tuệ nhân tạo tích hợp quản lý quan hệ khách hàng, phục vụ nhiều doanh nghiệp dùng chung, nhằm
giải quyết đồng thời ba vấn đề đó.

Hệ thống được tổ chức thành nhiều dịch vụ chạy trong mười tám vùng chứa. Khối nghiệp vụ viết
bằng Java 21 và Spring Boot, khối trí tuệ nhân tạo viết bằng Python và FastAPI, còn các mô hình
học máy chạy ở một tầng suy luận riêng trên CPU sau khi đã lượng tử hóa xuống số nguyên 8 bit.
Dữ liệu lưu trên PostgreSQL kèm phần mở rộng pgvector; việc cách ly dữ liệu giữa các doanh
nghiệp đặt ở tầng cơ sở dữ liệu bằng cơ chế bảo mật mức dòng, nên khi lập trình viên viết thiếu
điều kiện lọc thì truy vấn trả về rỗng thay vì trả về dữ liệu của doanh nghiệp khác. Phần hỏi
đáp tài liệu dùng kỹ thuật sinh câu trả lời có tăng cường truy hồi, chạy song song một làn tìm
theo vector và một làn tìm theo từ khóa rồi hợp nhất bằng thứ hạng nghịch đảo. Toàn bộ luồng xử
lý tuân theo nguyên tắc chọn công cụ rẻ nhất đủ dùng, lần lượt là luật, mô hình học máy rồi mới
tới mô hình ngôn ngữ lớn.

Kết quả thu được gồm một hệ thống chạy đầu cuối với bốn mươi bảng dữ liệu và 808 hàm kiểm thử,
trong đó khối nghiệp vụ chạy 321 trường hợp không lỗi trên cơ sở dữ liệu thật dựng bằng
Testcontainers. Bộ phân loại ý định đạt Macro-F1 0,712 trên tập hai trăm câu do người gõ tay, với
độ trễ phân vị 95 là 72,4 mili-giây trên CPU hai luồng; cơ chế bỏ phiếu trắng cho hệ thống hỏi
lại thay vì đoán khi độ tự tin thấp. Hệ thống hỏi đáp tài liệu đạt độ phủ truy hồi recall@5 bằng
0,74 ở cấu hình tìm kiếm lai đang dùng. Chuỗi từ cuộc trò chuyện tới khách hàng tiềm năng rồi tới
cơ hội bán hàng hoạt động liền mạch, giữ nguyên liên kết ngược về hội thoại gốc. Đề tài chưa
triển khai lên máy chủ thật và chưa đo hiệu năng dưới tải đồng thời; đây là hai việc được nêu rõ
ở phần hạn chế.

**Từ khóa:** chatbot, trí tuệ nhân tạo, mô hình ngôn ngữ lớn, kỹ thuật RAG, tìm kiếm lai, hợp
nhất thứ hạng nghịch đảo, phân loại ý định, quản lý quan hệ khách hàng, nền tảng nhiều doanh
nghiệp dùng chung, cách ly dữ liệu mức dòng, suy luận trên CPU, lượng tử hóa INT8.

# ABSTRACT

Customers of small and medium-sized enterprises in Vietnam reach out through many channels and
expect an immediate reply, while the support team usually consists of only one or two people.
Most of the questions repeat: prices, warranty terms, delivery times. Scripted button-based
chatbots cannot handle questions that fall outside the script, whereas connecting a large
language model directly to the chat window risks inventing policies that do not exist. On top of
that, conversations typically end without leaving any trace in the customer relationship
management system. This thesis builds a multi-tenant AI chatbot platform integrated with customer
relationship management to address these three problems at once.

The system is organised as a set of services running in eighteen containers. The business layer
is written in Java 21 with Spring Boot, the artificial intelligence layer in Python with FastAPI,
and the machine learning models run in a separate inference tier on CPU after being quantised to
8-bit integers. Data is stored in PostgreSQL with the pgvector extension; tenant isolation is
enforced at the database layer through row-level security, so that a missing filter in
application code yields an empty result set rather than another tenant's data. Document question
answering uses retrieval-augmented generation, running a vector lane and a keyword lane in
parallel and merging them with reciprocal rank fusion. The whole processing pipeline follows the
principle of choosing the cheapest adequate tool, in the order of rules, then machine learning,
and only then a large language model.

The resulting system runs end to end with forty database tables and 808 test functions, of which
the business module executes 321 cases without failure against a real database provisioned by
Testcontainers. The intent classifier reaches a macro-F1 of 0.712 on a two-hundred-sentence
human-written test set, with a 95th percentile latency of 72.4 milliseconds on two CPU threads;
an abstention mechanism makes the system ask for clarification instead of guessing when
confidence is low. The document retrieval system achieves a recall@5 of 0.74 under the hybrid
configuration currently in use. The chain from conversation to lead to sales opportunity works
without interruption and preserves the link back to the originating conversation. The project has
not yet been deployed to a production server and has not been measured under concurrent load;
both are stated explicitly in the limitations section.

**Keywords:** chatbot, artificial intelligence, large language model, retrieval-augmented
generation, hybrid search, reciprocal rank fusion, intent classification, customer relationship
management, multi-tenant platform, row-level security, CPU inference, INT8 quantisation.

# LỜI CẢM ƠN

Để hoàn thành chương trình đào tạo tại Khoa Công nghệ Thông tin, Trường Đại học Công nghiệp
Thành phố Hồ Chí Minh, cũng như hoàn thiện khóa luận tốt nghiệp với đề tài "Chatbot AI Chăm sóc
Khách hàng tích hợp CRM cho Doanh nghiệp Vừa và Nhỏ", bên cạnh nỗ lực của hai thành viên trong
nhóm, chúng em đã nhận được sự hướng dẫn và giúp đỡ từ nhiều phía.

Trước hết, chúng em xin gửi lời cảm ơn chân thành đến [HỌC VỊ VÀ TÊN GIẢNG VIÊN HƯỚNG DẪN] —
giảng viên hướng dẫn trực tiếp của đề tài. Trong suốt quá trình thực hiện, Thầy/Cô đã định hướng
phạm vi đề tài, góp ý thẳng thắn vào những chỗ nhóm làm chưa tới và tạo điều kiện để chúng em
theo đuổi hướng kỹ thuật mà nhóm lựa chọn.

Chúng em cũng xin cảm ơn quý Thầy/Cô trong Khoa Công nghệ Thông tin. Những kiến thức được truyền
đạt trong các học phần về cơ sở dữ liệu, phân tích thiết kế hệ thống, lập trình phân tán và học
máy chính là nền tảng để nhóm thực hiện đề tài này.

Cuối cùng, chúng em xin cảm ơn gia đình và bạn bè đã luôn động viên trong suốt quá trình học tập
và làm khóa luận.

Do giới hạn về thời gian và kinh nghiệm thực tế, báo cáo và sản phẩm khó tránh khỏi thiếu sót.
Nhóm rất mong nhận được nhận xét và góp ý của quý Thầy/Cô trong Hội đồng để đề tài được hoàn
thiện hơn.

Chúng em xin chân thành cảm ơn.
