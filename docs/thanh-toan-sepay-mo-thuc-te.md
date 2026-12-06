# Mở thanh toán thật (VietQR + SePay) — các bước còn lại

Trạng thái 06/12/2026. Phần **code đã xong và đã kiểm qua URL công khai**; chỉ còn ba việc
cần giấy tờ và tài khoản thật, không ai làm thay được.

## Đã kiểm, đạt

Bắn webhook từ Internet vào qua đường hầm ngrok → gateway `:8080` → java-core, dùng payload
đúng định dạng tài liệu `docs.sepay.vn/tich-hop-webhooks.html`:

| Tình huống | Kết quả | Trạng thái đơn |
|---|---|---|
| Không có header `Authorization` | HTTP 401 | — |
| Khoá sai | HTTP 401 | — |
| Thiếu tiền tố `Apikey ` | HTTP 401 | — |
| Khoá đúng, đơn không tồn tại | 200 `order_not_found` | — |
| `transferType=out` (tiền ra) | 200 `not_incoming` | — |
| Nội dung không chứa mã đơn | 200 `no_order_code` | — |
| Chuyển **thiếu** (400k < 490k) | 200 `insufficient_amount` | vẫn `PENDING` |
| Chuyển **đủ** 490k | 200 `PAID` | `PAID`, gói lên `STARTER/ACTIVE` |
| Lặp lại cùng `id` | 200 `duplicate` | `PAID` |
| Giao dịch khác, đơn đã trả | 200 `duplicate` | `PAID` |

Hai điều đo được đáng ghi:

- **ngrok không chèn trang cảnh báo với POST.** Lo ngại ban đầu là ngrok miễn phí chèn trang
  HTML cảnh báo khiến SePay nhận rác thay vì JSON. Đã thử POST trần, không gửi header
  `ngrok-skip-browser-warning`: request tới được java-core bình thường.
- **`img.vietqr.io` KHÔNG kiểm số tài khoản có tồn tại.** Gọi với số giữ chỗ `0123456789`
  vẫn trả HTTP 200 kèm ảnh SVG ~46 KB. Nghĩa là mã QR giả trông y như thật trên màn hình,
  chỉ khi quét bằng app ngân hàng mới biết là rỗng. Vì vậy `PaymentProperties.kiemTraCauHinh()`
  chặn khởi động nếu tắt chế độ dev mà số tài khoản vẫn là số giữ chỗ.

## Ba việc bạn phải tự làm

### Bước 1 — tài khoản ngân hàng thật

SePay kết nối **qua API ngân hàng** với: Vietcombank, BIDV, VietinBank, VPBank, MB, Sacombank,
ACB, MSB, TPBank, OCB, KienLongBank, Shinhan Bank. (Còn một cách nữa là qua **SMS biến động
số dư** — SePay cho một số điện thoại, bạn đăng ký nhận SMS của tài khoản về số đó.)

Vào `my.sepay.vn/bankaccount` → **+ Kết nối tài khoản**. SePay nói không hỏi mật khẩu
Internet Banking; vài ngân hàng (TPBank, VPBank) bắt đăng nhập trên trang của chính ngân hàng
để cấp quyền chia sẻ.

Dùng tài khoản cá nhân cho đồ án được, nhưng phải sửa `PAYMENT_ACCOUNT_NAME` thành **tên chủ
tài khoản thật, không dấu** — tên đó hiện lên mã QR cho khách thấy.

⚠️ **Webhook không hoạt động** với tài khoản chỉ dùng QR tĩnh NAPAS hoặc VA của terminal.

### Bước 2 — tạo webhook trên SePay

`my.sepay.vn/webhooks` → **+ Thêm webhook**. Form có 4 bước:

1. **Thông tin cơ bản** — tên; loại sự kiện chọn **"Có tiền vào"**; URL nhận webhook; định dạng
   dữ liệu để **JSON** (mặc định).
2. **Tài khoản và bộ lọc** — chọn tài khoản ngân hàng vừa kết nối ở bước 1.
3. **Bảo mật** — kiểu chứng thực chọn **API Key**. SePay sẽ gửi header
   `Authorization: Apikey <khoá>`. Copy khoá hiện ra ở đây.
4. **Cảnh báo** — kênh nhận thông báo khi webhook lỗi.

Đường dẫn webhook của hệ thống này:

```
https://<ten-mien-cong-khai>/api/v1/payments/webhook/sepay
```

Bật thêm tuỳ chọn **"Tự động gửi lại khi server trả lỗi"**.

**Nếu máy chủ của bạn chặn theo IP**, mở cho các IP SePay gọi ra:
`172.236.138.20`, `172.233.83.68`, `171.244.35.2`, `151.158.108.68`, `151.158.109.79`,
`103.255.238.139`, `45.57.137.67` — IPv6: `2400:8905::2000:8cff:fe98:45cd`,
`2600:3c15::2000:8aff:fedd:874b`.

### Bước 3 — điền vào `.env` rồi khởi động lại

`.env` ở gốc repo, đã được `.gitignore` (dòng 35) nên số tài khoản và khoá **không lên GitHub**.
Khối cấu hình đã có sẵn ở cuối tệp, chỉ cần đổi giá trị:

```
PAYMENT_BANK_CODE=MB                  # mã ngân hàng của bạn
PAYMENT_ACCOUNT_NUMBER=<số thật>      # KHÔNG để 0123456789
PAYMENT_ACCOUNT_NAME=<TEN CHU TK>     # không dấu, hiện lên QR
SEPAY_WEBHOOK_API_KEY=<khoá từ bước 2>
PAYMENT_ALLOW_DEV_SIMULATE=false      # tắt nút "tôi đã chuyển khoản" giả
```

```
docker compose up -d --force-recreate java-core
docker compose logs java-core | grep "THANH TOAN"
```

Thấy dòng `[THANH TOAN] Che do THAT: ...` là xong. Nếu app **không khởi động** thì đọc thông
báo lỗi — nó nói thẳng thiếu biến nào.

## Đường hầm công khai (khi chưa có máy chủ)

Ngày 18 "triển khai cloud HTTPS" đang hoãn, nên tạm dùng ngrok:

```
ngrok http 8080
```

URL hiện ra là `https://<random>.ngrok-free.dev`, ghép thêm
`/api/v1/payments/webhook/sepay` rồi dán vào bước 2.

⚠️ **URL ngrok miễn phí đổi mỗi lần khởi động lại** → phải sửa lại webhook trên SePay.
Tài khoản ngrok miễn phí nay được **1 tên miền tĩnh**: xem ở dashboard ngrok mục *Domains*,
nếu có thì chạy `ngrok http --url=<tên-miền-đó> 8080` để URL không đổi nữa.

## SePay gửi lại khi lỗi — nên không cần job đối soát

Trước đây tôi nghĩ phải tự viết job đối soát cho trường hợp webhook bị mất. Đọc tài liệu thì
SePay đã **tự gửi lại tối đa 7 lần**, giãn cách 1, 1, 2, 3, 5, 8, 13 phút (~33 phút). Một lần
khởi động lại server được bao phủ thoải mái. Hết 7 lần thì gửi lại tay ở `my.sepay.vn/webhookslog`
(nút "Gọi lại").

SePay coi là **thành công** khi đủ cả ba: HTTP 200 hoặc 201, thân JSON có `{"success": true}`,
và trả lời trong 30 giây. Đã kiểm: mọi nhánh của `handleSepayWebhook` đều trả 200 kèm
`"success": true`, trừ nhánh thiếu tiền trả `success: false` — **có chủ đích**, vì không nên
gửi lại một lần chuyển thiếu; nó sẽ hiện trong log webhook của SePay như một mục thất bại để
bạn biết mà xử lý tay.

## Còn thiếu — quyết định của bạn, không phải lỗi

**Trả tiền tháng nhưng chỉ được hết kỳ dùng thử.** Đo được: tenant đăng ký hôm nay có hạn dùng
thử 14 ngày; trả 490.000đ gói STARTER thì `period_end` **vẫn là 2026-12-19**, tức mất ~16 ngày.
`activatePaidPlan` chỉ đổi gói và giữ nguyên mốc kỳ khi kỳ hiện tại chưa hết
(`SubscriptionServiceImpl` dòng 178). Nhiều SaaS làm vậy có chủ đích, nhưng ở đây kỳ dùng thử
ngắn hơn một tháng nên khách bị hụt. Cần chốt: nâng gói thì **mở kỳ mới một tháng**, hay giữ
mốc cũ?

**Chưa có hoá đơn / biên nhận.** Thu tiền doanh nghiệp thì họ sẽ hỏi.

**Hạ gói không hoàn tiền.** `POST /subscription/change` đặt lịch hạ từ kỳ sau, không tính tiền
thừa. Với đồ án thì ghi vào phần hạn chế là đủ.
