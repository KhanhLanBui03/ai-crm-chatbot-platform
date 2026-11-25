# Bộ sinh sáu sơ đồ Chương 4

Sáu sơ đồ trong `docs/report/sodo*.png` được **đặt tay từng toạ độ** bằng SVG, không dùng
Mermaid — bố cục tự động không kiểm soát được chuyện chữ đè nhau hay đường cắt nhau.

Phong cách: **sơ đồ kiến trúc kiểu đám mây** (giống tài liệu kiến trúc AWS). Mỗi thành phần là
một huy hiệu vuông bo góc tô màu, biểu tượng trắng bên trong, tên nằm ngay dưới. Các nhóm được
bọc trong vùng tô nền rất nhạt có thẻ nhãn ở góc trên trái.

## Cách sinh lại

```bash
cd docs/plan/sodo
python d1.py                                  # sinh d1.html (tương tự d2 … d6)
python -m http.server 8777 --bind 127.0.0.1
```

Mở `http://127.0.0.1:8777/d1.html` trong trình duyệt, chụp toàn trang, lưu đè lên
`docs/report/sodo1-trien-khai.png`.

> **Bắt buộc phục vụ qua HTTP.** Mở thẳng bằng `file://` thì trình duyệt chặn, và phông chữ
> Google Fonts cũng không tải được.

## Bảng màu

Mỗi nhóm một màu. Màu chọn đủ đậm để biểu tượng trắng bên trong vẫn đọc rõ khi in.

| Khoá | Mã màu | Dùng cho |
|---|---|---|
| `khach` | `#6D28D9` tím | người dùng, giao diện |
| `cong` | `#C2410C` cam | cổng vào, điểm rẽ nhánh |
| `nghiepvu` | `#1D4ED8` lam | dịch vụ nghiệp vụ |
| `ai` | `#047857` lục | dịch vụ AI, kết quả thành công |
| `suyluan` | `#0E7490` ngọc | mô hình suy luận |
| `dulieu` | `#3730A3` chàm | lưu trữ, tập dữ liệu |
| `canhbao` | `#B91C1C` đỏ | cổng chặn, cảnh báo, lỗi |
| `xam` | `#475569` xám | bên thứ ba |

## Chữ

| Vai trò | Phông | Cỡ |
|---|---|---|
| Tiêu đề hình | Instrument Serif | 1.75rem |
| Tên thành phần | Geist 600 | 12px |
| Chú thích dưới tên | Geist Mono | 9px |
| Nhãn vùng, nhãn đường | Geist Mono 500, giãn 0.18em, IN HOA | 8px |

## Luật đường nối

1. **Chỉ đi vuông góc**, góc bẻ là cung bo bán kính 10.
2. Đường nối phải **kết thúc trong bề ngang huy hiệu đích** (tâm ± 24). Trỏ ra ngoài là lỗi
   đã gặp hai lần.
3. Không đường nào cắt hay đè đường nào; hai đường song song cách nhau ít nhất 12px.
4. Đường toả ra từ một nút có nhiều đích thì **thoát qua hai cạnh bên**, không qua đáy —
   đi qua đáy sẽ cắt ngang nhãn nằm dưới huy hiệu.
5. Nhãn trên đường: ≤ 14 ký tự, IN HOA, đặt trên một mặt nạ nền giấy.

## Hai bẫy đã gặp

**Trình duyệt tự dịch trang sang tiếng Anh** và sửa luôn nội dung DOM. Ở bản vẽ bằng Mermaid
trước đây, việc này làm hỏng cú pháp sơ đồ trước khi thư viện kịp đọc. Mọi trang ở đây đều đặt
`translate="no"` và `<meta name="google" content="notranslate">`.

**CSS thắng thuộc tính `fill` của SVG.** Lớp `.eyebrow` đặt `fill` trong khối `<style>`, nên
`fill="#ffffff"` viết thẳng trên thẻ `<text>` bị thua và chữ trên thẻ nhãn vùng không trắng.
Phải dùng `style="fill:#ffffff"` nội tuyến.

## Ghi công

Biểu tượng lấy từ **Tabler Icons** (giấy phép MIT, https://github.com/tabler/tabler-icons),
tập hợp theo bộ quy tắc `cathrynlavery/diagram-design` (MIT). Danh sách dùng trong `icons.py`.
