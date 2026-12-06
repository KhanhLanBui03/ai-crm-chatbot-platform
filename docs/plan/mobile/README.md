# Kế hoạch Xây dựng Ứng dụng Mobile (`mobile-app/`) Dùng chung Backend

> Tài liệu chuẩn hóa dành cho AI Coding Agents (Antigravity, Claude Code, Codex, Cursor…) và thành viên dự án để triển khai phiên bản Mobile cho nền tảng **AI CRM Chatbot Platform**, kết nối trực tiếp vào cụm backend dùng chung (`gateway:8080` → `java-core:8081` → `ai-service:8000`) song song với `web-dashboard/` và `web-widget/`.

---

## 1. Bối cảnh & Mục tiêu

* **Đối tượng sử dụng:** Nhân viên chăm sóc khách hàng (`AGENT`) và Quản trị viên doanh nghiệp (`TENANT_ADMIN`).
* **Giá trị cốt lõi trên di động:** Cho phép trực Hộp thư mọi lúc mọi nơi, nhận cảnh báo và tiếp nhận các hội thoại do tác tử AI bàn giao (`PENDING_AGENT`), trò chuyện với khách hàng, xem tóm tắt AI 4 phần (`UC026`), ghi nhận Lead/Deal/Hoạt động CRM và theo dõi KPI Tổng quan (`UC036`) ngay trên điện thoại Android/iOS.
* **Nguyên tắc dùng chung Backend:**
  * Không dựng backend riêng cho Mobile.
  * Toàn bộ dữ liệu nghiệp vụ đi qua **API Gateway (`:8080`)** với tiền tố `/api/v1/**`, dùng chung PostgreSQL + RLS, Redis, Kafka và `ai-service` với `web-dashboard`.
  * Chỉ mở rộng nhỏ phần xác thực (`refreshToken`) ở `java-core` sao cho **tương thích ngược 100%** với cơ chế `HttpOnly Cookie` của `web-dashboard`.

---

## 2. Ngăn xếp Công nghệ (Tech Stack Chốt)

| Thành phần | Lựa chọn | Ghi chú |
| :--- | :--- | :--- |
| Framework | **React Native + Expo SDK (Expo Router)** | Dùng TypeScript, dễ chạy thử trực tiếp bằng Expo Go (QR) và đóng gói `.apk` qua EAS Build |
| Điều hướng | **Expo Router** (file-based routing) | Phân tách `(auth)/`, `(tabs)/` và màn chi tiết `[id].tsx` |
| HTTP & State | **Axios** + **@tanstack/react-query** | Bóc vỏ `ApiResponse<T>`, tự động xếp hàng làm mới JWT khi 401, hỗ trợ pull-to-refresh và polling thông minh |
| Lưu trữ bảo mật | **expo-secure-store** | Lưu `accessToken`, `refreshToken`, `customApiUrl` mã hóa ở Keystore/Keychain |
| Hợp đồng kiểu | **openapi-typescript** | Sinh từ `docs/openapi/dashboard-api.yaml` → `mobile-app/src/types/api-schema.d.ts` |
| Icon & Ngày tháng | **lucide-react-native**, **date-fns** | Đồng nhất phong cách biểu tượng & định dạng ngày tiếng Việt với `web-dashboard` |

---

## 3. Luật Bất Biến Dành cho AI Agent

Mọi AI Agent thực thi theo kế hoạch này **BẮT BUỘC** tuân thủ 5 quy tắc sau (kế thừa từ `CLAUDE.md` ở gốc repo):

1. **Mọi request từ `mobile-app` phải qua Gateway (`/api/v1/**`):** Không bao giờ cấu hình Mobile gọi thẳng `java-core:8081` hay `ai-service:8000`.
2. **Không gửi `tenant_id` từ client:** `java-core` luôn trích xuất `tenantId` và `userId` từ JWT đã xác thực (`CurrentActor.requireTenantId()`). Không nhét `tenantId` vào query, body hay path.
3. **Tương thích ngược tuyệt đối với `web-dashboard`:** Khi sửa `AuthController` / `AuthService` / `KetQuaDangNhap` ở Giai đoạn 0, nếu client không gửi header `X-Client-Type: mobile` thì hành vi và JSON phản hồi của Web phải giữ nguyên như cũ (`HttpOnly Cookie`, không trả `refreshToken` ra body cho trình duyệt).
4. **Không nhúng khóa bí mật vào Mobile:** Tuyệt đối không đưa API key Resend (`VITE_RESEND_API_KEY`), API key LLM (Gemini/Anthropic), hoặc `X-Internal-Token` vào mã nguồn hay `.env` của `mobile-app/`. OTP quên mật khẩu phải đi qua backend `/api/v1/auth/*`.
5. **Quy tắc Git & Commit:** Message commit viết **tiếng Việt không dấu**, giải thích *vì sao*, không thêm trailer `Co-Authored-By: Claude` hoặc `Generated with Claude Code`. Không sửa hoặc commit file `data/annotations/dev_b.csv`.

---

## 4. Lộ trình & Tài liệu Chi tiết

Thực hiện tuần tự từ `01` đến `04`:

| Tệp tài liệu | Giai đoạn | Nội dung chính | Tiêu chí hoàn thành (DoD) |
| :--- | :--- | :--- | :--- |
| [01-backend-shared-auth.md](./01-backend-shared-auth.md) | **GĐ 0** | Mở rộng `/auth/login`, `/auth/refresh`, `/auth/logout` hỗ trợ `X-Client-Type: mobile` & body `refreshToken` | `mvn test-compile` sạch; Web giữ nguyên cookie; Mobile nhận và làm mới được token |
| [02-mobile-architecture-and-setup.md](./02-mobile-architecture-and-setup.md) | **GĐ 1** | Khởi tạo `mobile-app/`, sinh type OpenAPI, cấu hình `SecureStore`, `axiosClient`, `AuthProvider`, `AppState` polling | `npx tsc --noEmit` sạch; mở app lên kiểm tra được kết nối tới `gateway:8080` |
| [03-screens-and-api-contracts.md](./03-screens-and-api-contracts.md) | **GĐ 2–3** | Đặc tả 1-1 cho Auth, 5 Tab chính (`Tổng quan`, `Hộp thư`, `Khách hàng`, `Bán hàng`, `Thêm`) & các màn chi tiết | Toàn bộ endpoint khớp `java-core` đang chạy; thao tác được từ đầu đến cuối trên dữ liệu thật |
| [04-build-deploy-and-phase2.md](./04-build-deploy-and-phase2.md) | **GĐ 4** | Cấu hình `app.json`, `eas.json`, kết nối IP LAN / Tunnel, smoke test 10 ca, và kiến trúc Phase 2 (Push Notification, WS) | Quét QR Expo Go chạy trên điện thoại thật + build thành công `.apk` (`preview`) |
