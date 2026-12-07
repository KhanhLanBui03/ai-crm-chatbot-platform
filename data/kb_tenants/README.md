# Bộ tài liệu Kho tri thức PDF theo từng Tenant (Demo Multi-Tenant)

Thư mục này chứa tài liệu PDF chuyên nghiệp (3–4 trang A4/tệp, trình bày bảng biểu, điều khoản và câu hỏi thường gặp chuẩn doanh nghiệp), khớp 100% với 4 trang web bán hàng trong `web-widget/` để bạn tải trực tiếp lên Dashboard của từng tenant (mật khẩu mẫu `Admin@123456`).

- Mã nguồn Markdown nằm tại [_nguon/](file:///e:/KLTN/ai-crm-chatbot-platform/data/kb_tenants/_nguon/), biên dịch thành PDF bằng [_tao_pdf_tenants.py](file:///e:/KLTN/ai-crm-chatbot-platform/data/kb_tenants/_tao_pdf_tenants.py).

## Bảng ánh xạ & Tài liệu tải lên theo từng Tenant

| Thư mục | Doanh nghiệp | Đăng nhập (`TENANT_ADMIN`) | Trang web Widget | Tài liệu tải lên (`Tri thức -> Tải lên tài liệu`) |
|---|---|---|---|---|
| [ngan-ha/](file:///e:/KLTN/ai-crm-chatbot-platform/data/kb_tenants/ngan-ha/) | **Siêu Thị Điện Máy Ngân Hà** | `admin@nganha.vn` | `http://localhost:3000/demo-truoc.html` | `bang-gia-2026.pdf`, `chinh-sach-bao-hanh.pdf`, `chinh-sach-tra-gop.pdf`, `chinh-sach-doi-tra.docx`, `gio-mo-cua-chi-nhanh.txt` |
| [an-tam/](file:///e:/KLTN/ai-crm-chatbot-platform/data/kb_tenants/an-tam/) | **Phòng Khám Đa Khoa An Tâm** | `admin@antam.vn` | `http://localhost:3000/tenant-antam.html` | `bang-gia-dich-vu-an-tam-2026.pdf` (**4 trang**), `quy-trinh-dat-lich-thanh-toan-va-bao-hanh-an-tam.pdf` (**4 trang**), `ho-so-chuyen-khoa-bac-si-va-huong-dan-hau-phau-an-tam.pdf` (**3 trang**) |
| [tri-viet/](file:///e:/KLTN/ai-crm-chatbot-platform/data/kb_tenants/tri-viet/) | **Nhà Sách Trí Việt** | `admin@triviet.vn` | `http://localhost:3000/tenant-triviet.html` | `danh-muc-sach-noi-bat-tri-viet-2026.pdf` (**3 trang**), `chinh-sach-giao-hang-dong-goi-va-doi-tra-sach.pdf` (**3 trang**), `the-thanh-vien-clb-ban-doc-va-don-hang-doanh-nghiep.pdf` (**3 trang**) |
| [gio-bien/](file:///e:/KLTN/ai-crm-chatbot-platform/data/kb_tenants/gio-bien/) | **Cà Phê Gió Biển Roastery** | `admin@gioben.vn` | `http://localhost:3000/tenant-giobien.html` | `thuc-don-do-uong-banh-va-hat-rang-gio-bien.pdf` (**3 trang**), `ho-so-hat-rang-va-cam-nang-pha-che-gio-bien.pdf` (**3 trang**), `chinh-sach-giao-hang-cua-hang-va-ban-si-b2b-gio-bien.pdf` (**3 trang**) |

## Gợi ý câu hỏi test RAG & cách ly chéo tenant (RLS)

1. **Test đúng doanh nghiệp (trả lời có trích dẫn `[1]` kèm số trang PDF):**
   - **An Tâm:** *"Niềng răng mắc cài sứ giá bao nhiêu, có được trả góp 0% không và bảo hành thế nào?"*
   - **Trí Việt:** *"Đơn sách bao nhiêu tiền thì được miễn phí giao hàng, nếu sách thiếu trang thì đổi trong mấy ngày?"*
   - **Gió Biển:** *"Hạt Gió Sớm giá bao nhiêu, pha V60 tỷ lệ thế nào và đặt sỉ từ mấy kg được chiết khấu?"*
2. **Test chéo doanh nghiệp (phải từ chối `NOT_COVERED`, không rò rỉ dữ liệu):**
   - Hỏi *"Niềng răng mắc cài sứ giá bao nhiêu?"* trên widget **Ngân Hà** hoặc **Gió Biển** → AI phải từ chối lịch sự vì kho tri thức doanh nghiệp đó không có thông tin nha khoa.
   - Hỏi *"Cold Brew Cam Vàng Thảo Mộc giá bao nhiêu?"* trên widget **An Tâm** → AI phải từ chối, không lấy nhầm dữ liệu của **Gió Biển**.
