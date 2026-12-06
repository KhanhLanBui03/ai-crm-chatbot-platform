# Giai đoạn 2 & 3: Đặc tả Màn hình MVP & Hợp đồng API Dùng chung

> Tài liệu này ánh xạ **1-1** từng màn hình trên Mobile App với các Controller thực tế đang chạy trong `java-core` (trên nhánh `develop`). Tuyệt đối không gọi các endpoint chưa có ở backend.

---

## 1. Phạm vi Endpoint: Dùng thật vs Chưa có ở Backend

### ✅ ĐƯỢC DÙNG (Đã có Controller thật trong `java-core`)
* Auth & Profile: `/api/v1/auth/login`, `/refresh`, `/logout`, `/send-otp`, `/verify-otp`, `/forgot-password`, `/reset-password`, `/me`
* Tổng quan & Phân tích: `/api/v1/analytics/overview`, `/api/v1/analytics/conversations`
* Hộp thư & Hội thoại: `/api/v1/conversations/**`, `/api/v1/ai-interactions/{id}/feedback`
* Khách hàng & Thẻ/Ghi chú: `/api/v1/contacts`, `/api/v1/contacts/{id}`, `/api/v1/contacts/{id}/notes/**`, `/api/v1/tags/**`, `/api/v1/contacts/{id}/tags/**`
* Bán hàng: `/api/v1/leads/**`, `/api/v1/pipelines`, `/api/v1/deals/**`, `/api/v1/activities/**`
* Doanh nghiệp & Gói: `/api/v1/tenant`, `/api/v1/subscription`, `/api/v1/usage`, `/api/v1/plans`

### ⛔ KHÔNG ĐƯA VÀO MOBILE MVP (Chưa có Controller / Đang hoãn ở Backend)
* `PATCH /api/v1/contacts/{id}` (Backend chỉ có `GET /contacts`, `POST /contacts`, `GET /contacts/{id}`, `POST /contacts/{id}/merge` — **không tạo form sửa Contact**).
* `/api/v1/channels/**`, `/api/v1/mcp-servers/**`, `/api/v1/tools/**`, `/api/v1/tool-calls/**`, `/api/v1/knowledge/search`.
* WebSocket `/ws` STOMP (Gateway chưa mở route `/ws` — Mobile dùng **Polling 5 giây** khi đang mở màn Hộp thư/Chat).

---

## 2. Đặc tả Chi tiết Từng Màn hình

### 2.1. Nhóm Xác thực — `app/(auth)/`

#### Màn `login.tsx`
* **Thành phần UI:** Logo/Tên ứng dụng, ô Email, ô Mật khẩu (có nút ẩn/hiện), nút `Đăng nhập`, link `Quên mật khẩu?`, và nút nhỏ `Cài đặt máy chủ` ở góc dưới để nhập URL Gateway (ví dụ `http://192.168.1.10:8080`) trước khi đăng nhập.
* **API:** `POST /api/v1/auth/login`
  * Header: `X-Client-Type: mobile`
  * Body: `{ email: string, password: string }`
  * Response: `{ accessToken: string, refreshToken: string, nguoiDung: NguoiDungHienTai }`
* **Xử lý lỗi:**
  * `401` → hiện thông báo từ server (`Email hoặc mật khẩu không chính xác`).
  * `403` → tài khoản bị vô hiệu hóa (`DISABLED`).
  * `423` → tài khoản bị khóa tạm 15 phút (sai mật khẩu 5 lần).
* **Lưu ý vai trò:** Nếu `nguoiDung.scope === 'PLATFORM'` (Platform Admin không gắn `tenantId`), hiện cảnh báo lịch sự rằng bản Mobile phục vụ nhân viên/quản trị doanh nghiệp (`TENANT`) và không cho vào workspace tenant rỗng.

#### Màn `forgot-password.tsx`
* Luồng 3 bước chuẩn Backend (tuyệt đối không tự tạo OTP ở client):
  1. Nhập email → `POST /api/v1/auth/forgot-password` `{ email }` (hoặc `POST /api/v1/auth/send-otp` `{ email, purpose: 'FORGOT_PASSWORD' }`).
  2. Nhập mã OTP 6 số → `POST /api/v1/auth/verify-otp` `{ email, otpCode, purpose: 'FORGOT_PASSWORD' }` → nhận `resetToken` (nếu endpoint trả token) hoặc giữ `otpCode`.
  3. Nhập mật khẩu mới → `POST /api/v1/auth/reset-password` `{ email, otpCode, token, newPassword }` → chuyển về `login.tsx`.

---

### 2.2. Tab 1: Tổng quan (`app/(tabs)/index.tsx`)

* **API:**
  * `GET /api/v1/analytics/overview?from=YYYY-MM-DD&to=YYYY-MM-DD` → `TongQuan`
  * `GET /api/v1/analytics/conversations?from=YYYY-MM-DD&to=YYYY-MM-DD` → `DiemHoiThoaiNgay[]`
* **Thành phần UI:**
  * Chip chọn khoảng thời gian: `7 ngày` | `30 ngày` | `90 ngày` (tính `from`/`to` bằng `date-fns`).
  * Thẻ hành động nổi bật trên đầu: **Hội thoại đang chờ nhân viên** (`pendingConversations`) — bấm vào điều hướng thẳng sang Tab `Hộp thư` với bộ lọc `Chờ nhận`.
  * Lưới 2 cột các thẻ KPI:
    1. **Tỷ lệ AI tự xử lý:** `${Math.round(botResolvedRate * 100)}%` (phụ chú `${resolved} hội thoại đã đóng`).
    2. **Hội thoại mới:** `conversationsStarted`.
    3. **Chuyển nhân viên:** `handoffs`.
    4. **Thời gian phản hồi đầu:** `avgFirstResponseSeconds` (hiển thị giây/phút hoặc `—` nếu `null`).
    5. **Lead tạo mới:** `leadsCreated`.
    6. **Deal thắng / Doanh thu:** `dealsWon` đơn · `dealValueTotal` (định dạng `vi-VN` + `₫`).
    7. **Chi phí AI:** `costVnd`.
  * Khối tóm tắt 7 ngày gần nhất từ `DiemHoiThoaiNgay[]` (liệt kê dạng thẻ/thanh tiến độ đơn giản theo ngày để dễ đọc trên màn hình dọc, tránh biểu đồ đường quá bé).
  * Chú thích nhỏ `Cập nhật lúc HH:mm dd/MM` từ `updatedAt` và hỗ trợ `RefreshControl`.

---

### 2.3. Tab 2: Hộp thư & Màn Chat (`app/(tabs)/inbox.tsx` + `app/conversations/[id].tsx`)

Đây là **luồng quan trọng nhất trên Mobile**, cần tối ưu thao tác 1 chạm cho nhân viên trực chat.

#### A. Danh sách Hộp thư (`app/(tabs)/inbox.tsx`)
* **API:**
  * `GET /api/v1/conversations?scope=<all|mine|unassigned>&status=<...>&q=<...>&page=<0..>&size=25`
  * `GET /api/v1/conversations/waiting-count` → `{ waiting: number }` (gắn làm badge đỏ trên biểu tượng Tab `Hộp thư`, poll 10 giây khi app active).
  * `GET /api/v1/conversations/queue-status` → hiển thị banner cảnh báo màu vàng/đỏ nếu có hội thoại chờ quá SLA (`overSlaCount > 0`).
* **UI:**
  * Ô tìm kiếm theo tên/SĐT khách hàng hoặc nội dung cuối (`debounce 350ms`).
  * Segmented Tab lọc `scope`: **Tất cả (`all`)** | **Của tôi (`mine`)** | **Chờ nhận (`unassigned`)**.
  * Chip lọc nhanh `status`: `Mọi trạng thái`, `BOT_HANDLING`, `PENDING_AGENT`, `AGENT_HANDLING`, `RESOLVED`.
  * Mỗi item trong `FlatList` hiển thị: Avatar chữ cái đầu + tên khách (`contactName`), chip kênh (`WEB_WIDGET`/`ZALO`/`FACEBOOK`), thời gian tin cuối (`lastMessageAt`), trích đoạn tin cuối (`lastMessagePreview`), badge số tin chưa đọc (`unreadCount`), chip trạng thái hội thoại & người phụ trách (`assignedUserName`).

#### B. Chi tiết Hội thoại & Chat (`app/conversations/[id].tsx`)
* **API đọc & polling:**
  * `GET /api/v1/conversations/{id}` → `HoiThoaiChiTiet` (gồm metadata + danh sách `messages`).
  * Khi vừa mở màn hình (và mỗi khi có tin mới đến lúc đang mở): gọi `POST /api/v1/conversations/{id}/read` để đặt `unreadCount = 0`.
  * **Polling thông minh:** Bật `refetchInterval: 5000` khi `useIsFocused() && appState === 'active'`; tạm dừng ngay khi chuyển màn hình hoặc ẩn app.
* **Hiển thị Tin nhắn (`TinNhan`):**
  * `SYSTEM`: căn giữa, chữ nhỏ màu xám (nhật ký chuyển giao / đóng hội thoại).
  * `CUSTOMER`: bong bóng bên trái, nền sáng viền nhạt.
  * `BOT`: bong bóng bên phải (hoặc trái kèm badge `Trợ lý AI` tùy layout nhất quán với nhân viên bên phải) — đề xuất: **Khách bên trái**, **AI & Nhân viên bên phải** (tách màu + nhãn `AI` / tên nhân viên để dễ theo dõi mạch chat).
    * Nếu `degraded === true`: hiển thị badge cảnh báo nhỏ `Trả lời tạm`.
    * Nếu có `citations` (`metadata.citations` hoặc `tin.citations`): hiển thị dòng `Nguồn tham khảo (N)` — bấm vào mở rộng xem `documentTitle` + `snippet`.
    * Nếu có `aiInteractionId`: hiển thị 2 nút nhỏ 👍 / 👎 để nhân viên đánh giá chất lượng câu trả lời Bot (`UC027`). Khi bấm 👎 mở Modal chọn 1 trong 4 lý do (`WRONG_INFO`, `IRRELEVANT`, `INCOMPLETE`, `BAD_TONE`) + ô nhận xét (`comment`) + ô câu trả lời đúng (`correctedAnswer`), gọi `POST /api/v1/ai-interactions/{aiInteractionId}/feedback`.
  * `AGENT`: bong bóng bên phải màu Navy, kèm tên người gửi.
* **Thanh Thao tác Nhanh (Header / Action Sheet):**
  * Nếu chưa gán cho mình hoặc đang `PENDING_AGENT`: nút **Tiếp nhận** → `POST /api/v1/conversations/{id}/assign` (body `{}`).
  * Menu `⋯` (Action Sheet):
    * **Giao cho đồng nghiệp:** Tải `GET /api/v1/conversations/assignees` → chọn nhân viên → `POST /{id}/assign` `{ assigneeUserId }`.
    * **Trả về hàng chờ:** Nhập lý do → `POST /{id}/release` `{ reason }`.
    * **Chuyển Bot / Chuyển Người:** `POST /{id}/handoff` `{ direction: 'BOT_TO_AGENT' | 'AGENT_TO_BOT', reason }`.
    * **Đánh dấu đã giải quyết:** `POST /{id}/status` `{ status: 'RESOLVED' }`.
* **Nút mở Sheet "Ngữ cảnh & Tóm tắt AI" (icon `Sparkles` / `Info` trên header):**
  * Gọi `GET /api/v1/conversations/{id}/context` → `NguCanhHoiThoai`.
  * Hiển thị 3 phần gọn trong Modal/BottomSheet:
    1. **Tóm tắt AI 4 phần (`summaryData`):** Nhu cầu chính, Thông tin khách đã cung cấp, Vấn đề chưa giải quyết, Bước tiếp theo (kèm `summaryTrigger`, `summaryModelVersion`). Có nút **Tóm tắt lại** (`POST /api/v1/conversations/{id}/summary`).
    2. **Hồ sơ khách hàng liên kết:** Tên, SĐT, Email, link bấm sang `/contacts/{contactId}`.
    3. **Nút nhanh "Tạo Lead từ hội thoại này":** Mở modal tạo Lead điền sẵn `contactId` và `sourceConversationId = id` → `POST /api/v1/leads`.
* **Ô nhập & Gửi tin nhắn (`POST /api/v1/conversations/{id}/messages`):**
  * Body: `{ content, contentType: 'TEXT' }`.
  * Khi `status === 'RESOLVED' || status === 'CLOSED'`: ẩn hoặc disable ô gửi kèm ghi chú `Hội thoại đã đóng`.

---

### 2.4. Tab 3: Khách hàng (`app/(tabs)/contacts.tsx` + `app/contacts/[id].tsx`)

* **Danh sách (`contacts.tsx`):**
  * `GET /api/v1/contacts?q=<...>&status=<...>&page=<0..>&size=20` (backend hỗ trợ tìm tiếng Việt không dấu).
  * Nút `+` tạo khách hàng mới: mở modal nhập `fullName`, `phone`, `email`, checkbox `Đã đồng ý xử lý dữ liệu cá nhân (Nghị định 13)` (`consentGranted: true`, `consentSource: 'AGENT_MANUAL'`). Gọi `POST /api/v1/contacts`. Nếu response trả về `duplicateCandidates.length > 0`, hiện Alert cảnh báo có hồ sơ có thể trùng để nhân viên biết.
* **Chi tiết Khách hàng (`app/contacts/[id].tsx`):**
  * `GET /api/v1/contacts/{id}` → hiển thị tên, SĐT (có nút bấm `Linking.openURL('tel:...')` để gọi ngay), email (`mailto:`), các kênh định danh (`channelIdentities`), trạng thái đồng thuận dữ liệu.
  * **Thẻ (Tags):**
    * Hiển thị danh sách thẻ của khách (`tags`).
    * Nút `+ Gắn thẻ` mở danh sách thẻ từ `GET /api/v1/tags` (hoặc tạo thẻ mới bằng `POST /api/v1/tags` `{ name, color }`), chạm để gắn `PUT /api/v1/contacts/{id}/tags/{tagId}`, chạm icon `×` để gỡ `DELETE /api/v1/contacts/{id}/tags/{tagId}`.
  * **Ghi chú nội bộ (`GET /api/v1/contacts/{id}/notes`):**
    * Thêm ghi chú: `POST /api/v1/contacts/{id}/notes` `{ content }`.
    * Ghim/bỏ ghim hoặc sửa nội dung: `PATCH /api/v1/contacts/{id}/notes/{noteId}` `{ content?, isPinned? }`.
    * Xóa ghi chú: `DELETE /api/v1/contacts/{id}/notes/{noteId}` (xác nhận trước khi xóa).
  * Liệt kê nhanh hội thoại / Lead / Deal liên quan nếu có từ chi tiết hoặc link lọc.

---

### 2.5. Tab 4: Bán hàng (`app/(tabs)/sales.tsx` + `leads/[id].tsx` + `deals/[id].tsx`)

Dùng **Segmented Control** 3 phân mục ở đầu tab: **Lead** | **Deal** | **Việc của tôi** (kèm badge đỏ số lượng `overdue + today` từ `GET /api/v1/activities/todo-count`).

#### Phân mục 1: Lead & Chi tiết Lead (`app/sales/leads/[id].tsx`)
* **Danh sách:** `GET /api/v1/leads?q=...&status=...&source=...&page=0&size=20`. Hiển thị tên khách, sản phẩm quan tâm, ngân sách dự kiến (`budgetMin - budgetMax`), điểm tiềm năng (`currentScore`), nguồn (`AI_AUTO` / `MANUAL`), chip trạng thái (`NEW`, `CONTACTED`, `QUALIFIED`, `CONVERTED`, `DISQUALIFIED`).
* **Chi tiết Lead (`leads/[id].tsx`):**
  * `GET /api/v1/leads/{id}` → `LeadChiTiet` + `GET /api/v1/leads/{id}/scores` → lịch sử điểm `DiemLead[]` (kèm `topFactors`).
  * Đổi trạng thái theo đúng danh sách hợp lệ `allowedNextStatuses` (`PATCH /api/v1/leads/{id}`): nếu chọn `DISQUALIFIED`, bắt buộc chọn lý do loại (`disqualifyReason`: `NO_NEED`, `NO_BUDGET`, `COMPETITOR`, `UNRESPONSIVE`, `OTHER`).
  * Nút **Chuyển thành Deal** (khi chưa `CONVERTED` và chưa `DISQUALIFIED`): mở modal nhập tên Deal, giá trị dự kiến (`amount`), ngày chốt dự kiến (`expectedCloseDate`) → gọi `POST /api/v1/leads/{id}/convert` → điều hướng sang `deals/[newDealId]`.

#### Phân mục 2: Deal & Chi tiết Deal (`app/sales/deals/[id].tsx`)
* **Danh sách tối ưu cho Mobile (không kéo-thả):**
  * Tải phễu từ `GET /api/v1/pipelines` (chọn phễu mặc định hoặc cho chọn phễu).
  * Hiển thị thanh **chip giai đoạn cuộn ngang** ở trên (`Tất cả`, `Mới tiếp nhận (3)`, `Đã báo giá (2)`, ... kèm tổng tiền từng giai đoạn).
  * Tải `GET /api/v1/deals?pipelineId=<id>&stageId=<...>&size=200`. Highlight đỏ nếu `isOverdue === true`.
* **Chi tiết Deal (`deals/[id].tsx`):**
  * `GET /api/v1/deals/{id}` → `DealChiTiet`: tiêu đề, khách hàng, giá trị (`amount`), ngày chốt dự kiến, giai đoạn hiện tại, trạng thái (`OPEN`/`WON`/`LOST`), lịch sử chuyển giai đoạn (`stageHistory`).
  * Nút **Sửa giá trị / ngày chốt:** `PATCH /api/v1/deals/{id}` `{ title?, amount?, expectedCloseDate? }`.
  * Nút **Chuyển giai đoạn:** Mở Bottom Sheet liệt kê tất cả `stages` của phễu. Nếu chuyển sang giai đoạn có `isLost === true`, bắt buộc chọn `closeReason` (`PRICE`, `COMPETITOR`, `TIMING`, `NO_BUDGET`, `OTHER`). Nếu giai đoạn đích yêu cầu `requiredFields` (ví dụ `amount`) mà Deal chưa có, nhắc nhập trước khi gọi `POST /api/v1/deals/{id}/stage` `{ stageId, closeReason? }`.

#### Phân mục 3: Việc của tôi (`Hoạt động chăm sóc`)
* `GET /api/v1/activities?mine=true&bucket=<OVERDUE|TODAY|UPCOMING>&page=0&size=20`.
* Bộ lọc 3 nhóm: `Quá hạn` (`OVERDUE`), `Hôm nay` (`TODAY`), `Sắp tới` (`UPCOMING`), hoặc `Tất cả`.
* Thao tác nhanh trên mỗi thẻ hoạt động: nút **Hoàn thành** (`PATCH /api/v1/activities/{id}` `{ remindStatus: 'DONE', outcome: 'DONE' }`) hoặc **Ghi nhận kết quả** (mở modal chọn `outcome`: `DONE`, `NO_ANSWER`, `REFUSED`, `RESCHEDULED` + ghi chú).
* Nút `+ Ghi nhận hoạt động`: `POST /api/v1/activities` `{ contactId, leadId?, dealId?, type: 'CALL'|'MEETING'|'QUOTE'|'EMAIL'|'NOTE', subject, content, remindAt? }`.

---

### 2.6. Tab 5: Thêm & Cài đặt (`app/(tabs)/more.tsx`)

* **Thẻ hồ sơ cá nhân:** Hiển thị `fullName`, `email`, vai trò (`roleName`) từ `GET /api/v1/me`.
* **Hồ sơ doanh nghiệp & Gói dịch vụ:**
  * `GET /api/v1/tenant` → tên doanh nghiệp, ngành hàng, múi giờ, giọng điệu AI (`aiTone`), chế độ phân công (`assignmentMode`).
  * `GET /api/v1/subscription` → tên gói hiện tại, ngày hết hạn chu kỳ (`periodEnd`), trạng thái (`TRIALING`, `ACTIVE`, `EXPIRED`…).
  * `GET /api/v1/usage` → thanh tiến độ 4 chỉ số (`Hội thoại`, `AI Token`, `Người dùng`, `Tài liệu`).
* **Cấu hình Máy chủ (Developer / Demo Tool):**
  * Hiển thị URL API đang dùng (`http://192.168.1.x:8080` hoặc tunnel URL).
  * Nút sửa URL + nút **Kiểm tra kết nối** gọi `GET /api/v1/plans` (endpoint công khai, timeout 5 giây) để xác nhận thiết bị chạm tới `gateway` thành công trước khi đăng nhập/demo.
* **Đăng xuất:**
  * Xác nhận → gọi `POST /api/v1/auth/logout` `{ refreshToken }` → xóa token trong `SecureStore` → `queryClient.clear()` → chuyển về `/(auth)/login`.
