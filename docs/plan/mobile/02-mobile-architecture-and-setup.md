# Giai đoạn 1: Khởi tạo Dự án `mobile-app/` & Kiến trúc Nền

> Mục tiêu: Dựng khung dự án Expo + TypeScript sạch sẽ tại `mobile-app/`, đồng bộ kiểu OpenAPI từ `docs/openapi/dashboard-api.yaml`, cấu hình HTTP client tự động refresh token, lưu trữ bảo mật và điều hướng 5 tab chuẩn di động.

---

## 1. Khởi tạo Dự án & Dependencies

Yêu cầu máy phát triển: **Node.js >= 20** (`node -v` hiện tại: v20.20.2), npm >= 10.

```powershell
# Chạy từ thư mục gốc repo: e:\KLTN\ai-crm-chatbot-platform
npx create-expo-app@latest mobile-app --template tabs
cd mobile-app
npx expo install expo-router expo-secure-store expo-constants expo-linking react-native-safe-area-context react-native-screens lucide-react-native react-native-svg
npm install axios @tanstack/react-query date-fns
npm install -D openapi-typescript typescript
```

> Lưu ý cho AI Agent: Nếu template `--template tabs` đã cài sẵn `expo-router`, giữ cấu trúc `app/` gọn gàng và xoá các file/màn hình demo mặc định (`modal.tsx`, `two.tsx`, `StyledText.tsx`…) để tránh rác.

### Script trong `mobile-app/package.json`
Bổ sung script sinh type từ hợp đồng OpenAPI chung của dự án và script kiểm tra TypeScript:
```json
{
  "scripts": {
    "start": "expo start",
    "android": "expo start --android",
    "ios": "expo start --ios",
    "typecheck": "tsc --noEmit",
    "gen:api": "openapi-typescript ../docs/openapi/dashboard-api.yaml -o src/types/api-schema.d.ts"
  }
}
```
Chạy `npm run gen:api` ngay sau khi khởi tạo. **Không bao giờ sửa tay `src/types/api-schema.d.ts`.**

---

## 2. Cấu trúc Thư mục Chuẩn (`mobile-app/`)

```text
mobile-app/
├── app/                              # Expo Router (file-based navigation)
│   ├── _layout.tsx                   # Root: QueryClientProvider, AuthProvider, SafeAreaProvider, Route Guard
│   ├── (auth)/
│   │   ├── _layout.tsx
│   │   ├── login.tsx                 # Đăng nhập + nút cấu hình URL Server
│   │   └── forgot-password.tsx       # Quên mật khẩu 3 bước qua OTP Backend
│   ├── (tabs)/
│   │   ├── _layout.tsx               # Bottom Tab Bar: 5 tab chính + badge số chờ Hộp thư & Việc của tôi
│   │   ├── index.tsx                 # Tab 1: Tổng quan KPI (UC036)
│   │   ├── inbox.tsx                 # Tab 2: Hộp thư hội thoại (UC012, UC014, UC015)
│   │   ├── contacts.tsx              # Tab 3: Danh bạ khách hàng (UC016)
│   │   ├── sales.tsx                 # Tab 4: Bán hàng (Lead / Deal / Hoạt động)
│   │   └── more.tsx                  # Tab 5: Tài khoản, Doanh nghiệp, Hạn mức, URL Server, Đăng xuất
│   ├── conversations/
│   │   └── [id].tsx                  # Chi tiết hội thoại + Chat + Nguồn RAG + Tóm tắt AI (UC013, UC026, UC027)
│   ├── contacts/
│   │   └── [id].tsx                  # Hồ sơ khách 360° + Ghi chú + Thẻ (UC016, UC017)
│   └── sales/
│       ├── leads/
│       │   └── [id].tsx              # Chi tiết Lead + Lịch sử điểm + Chuyển Deal (UC032, UC033)
│       └── deals/
│           └── [id].tsx              # Chi tiết Deal + Lịch sử giai đoạn + Đổi giai đoạn (UC034)
├── src/
│   ├── api/
│   │   ├── client.ts                 # Axios instance, interceptor JWT/TraceId, bóc ApiResponse, hàng đợi refresh
│   │   ├── auth.ts                   # login, refresh, logout, me, send-otp, verify-otp, reset-password
│   │   ├── analytics.ts              # overview, conversations
│   │   ├── conversations.ts          # list, waiting-count, queue-status, detail, messages, assign, release, handoff, status, context, summary, feedback
│   │   ├── contacts.ts               # list, detail, create, notes CRUD, tags CRUD
│   │   ├── sales.ts                  # leads, convert, pipelines, deals, stage, activities, todo-count
│   │   └── platform.ts               # tenant, subscription, usage, plans
│   ├── auth/
│   │   ├── AuthContext.tsx           # State phiên đăng nhập, khôi phục khi mở app, logout sạch cache
│   │   └── tokenStorage.ts           # Wrapper expo-secure-store (accessToken, refreshToken, customApiUrl)
│   ├── components/
│   │   ├── StatusChip.tsx            # Chip trạng thái chuẩn hóa theo sắc thái (info/success/warning/danger/neutral)
│   │   ├── KpiCard.tsx               # Thẻ KPI nhỏ gọn cho màn hình điện thoại
│   │   ├── EmptyState.tsx            # Trạng thái rỗng / lỗi có nút Thử lại
│   │   └── LoadingScreen.tsx
│   ├── constants/
│   │   ├── theme.ts                  # Bảng màu Navy thương hiệu khớp web-dashboard (ADR-0011)
│   │   └── labels.ts                 # Nhãn tiếng Việt cho trạng thái hội thoại, nguồn Lead, lý do chuyển giao, lý do đánh giá
│   └── types/
│       ├── api.ts                    # ApiResponse<T>, Page<T>, ApiError
│       ├── api-schema.d.ts           # File tự sinh từ openapi-typescript
│       └── schema.ts                 # Alias ngắn gọn từ components['schemas'] (giống web-dashboard/src/types/schema.ts)
├── app.json
├── eas.json
├── package.json
└── tsconfig.json
```

---

## 3. Đặc tả Tầng Lưu trữ & HTTP Client (`src/api/client.ts`)

### 3.1. Quản lý Địa chỉ API Động (`src/auth/tokenStorage.ts`)
Vì IP LAN thay đổi khi đổi Wi-Fi hoặc chạy Emulator vs điện thoại thật, Mobile **không fix cứng** URL trong code:
* Keys trong `SecureStore`:
  * `crm_access_token`
  * `crm_refresh_token`
  * `crm_api_base_url`
* Hàm `getApiBaseUrl()` ưu tiên theo thứ tự:
  1. `customApiUrl` đọc từ `SecureStore` (nếu người dùng đã nhập trong app).
  2. `process.env.EXPO_PUBLIC_API_URL` (cấu hình trong `.env`).
  3. Mặc định dev: `Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080'`.
* Đảm bảo trim `/` cuối chuỗi URL để ghép với `/api/v1/...` không bị `//`.

### 3.2. Interceptor Request & Response (`src/api/client.ts`)
Sao chép đúng kiến trúc của `web-dashboard/src/api/axiosClient.ts`, thay phần cookie bằng `SecureStore` + `X-Client-Type: mobile`:

1. **Request Interceptor:**
   * Gắn `baseURL = await getApiBaseUrl()`.
   * Gắn `X-Client-Type: mobile`.
   * Gắn `X-Trace-Id`: sinh chuỗi UUID v4 (dùng `crypto.randomUUID()` nếu có, hoặc hàm helper tạo UUID ngẫu nhiên nhẹ tương thích Hermes trên RN).
   * Với mọi path không bắt đầu bằng `/api/v1/auth/` và không phải `GET /api/v1/plans`: đọc `accessToken` trong bộ nhớ/SecureStore và gắn header `Authorization: Bearer <accessToken>`.
2. **Response Interceptor (Bóc vỏ `ApiResponse`):**
   ```ts
   if (res.data && typeof res.data === 'object' && 'success' in res.data) {
     res.data = res.data.data
   }
   ```
3. **Refresh Token Queue khi gặp HTTP `401`:**
   * Bỏ qua refresh nếu path bắt đầu bằng `/api/v1/auth/` hoặc request đã có `_daThuLai = true`.
   * Dùng biến `dangLamMoi` + mảng `hangCho` để nếu nhiều query chạy song song bị `401` (ví dụ vừa mở Tab 1 hoặc quay lại từ background), **chỉ gọi `POST <baseURL>/api/v1/auth/refresh` đúng 1 lần** bằng `axios.post` trần (không đi qua interceptor để tránh vòng lặp).
   * Body gửi lên: `{ refreshToken }` lấy từ `SecureStore`.
   * Thành công → lưu `accessToken` mới vào `SecureStore` + bộ nhớ, giải phóng hàng chờ và gọi lại các request bị treo.
   * Thất bại → xóa `accessToken` + `refreshToken`, gọi callback `onSessionExpired()` trong `AuthContext` để điều hướng về `/(auth)/login`.

---

## 4. Quản lý Phiên & Bảo vệ Route (`src/auth/AuthContext.tsx` & `app/_layout.tsx`)

* Khi app khởi động (`bootstrap`):
  1. Đọc `accessToken` từ `SecureStore`.
  2. Nếu có token → gọi `GET /api/v1/me` để lấy `NguoiDungHienTai` (cũng tự kích hoạt refresh token nếu accessToken đã hết hạn nhưng refreshToken còn hạn).
  3. Nếu không có token hoặc refresh lỗi → `nguoiDung = null`.
* Trong `app/_layout.tsx`:
  * Theo dõi trạng thái `nguoiDung` và `segments` của `expo-router`:
    * Nếu chưa đăng nhập và không ở nhóm `(auth)` → `router.replace('/(auth)/login')`.
    * Nếu đã đăng nhập và đang ở `(auth)` → `router.replace('/(tabs)')`.
  * Lắng nghe `AppState.addEventListener('change', ...)`: khi app chuyển từ `background` về `active`, gọi `queryClient.invalidateQueries({ queryKey: ['conversations', 'waiting-count'] })` và `todo-count` để làm mới số badge ngay lập tức.

---

## 5. Quy chuẩn Giao diện Di động (`src/constants/theme.ts`)

* Dùng tông màu thương hiệu của `web-dashboard` (theo `docs/adr/0011` và màu navy mới):
  * Primary (Navy): `#0F2942` (hoặc `#1E3A5F` cho nút nổi bật)
  * Accent: `#2563EB`
  * Background: `#F8FAFC`, Card Surface: `#FFFFFF`, Border: `#E2E8F0`
  * Text Primary: `#0F172A`, Text Muted: `#64748B`
  * Semantic: Success `#16A34A`, Warning `#D97706`, Danger `#DC2626`
* Bắt buộc xử lý bàn phím và tai thỏ/thanh điều hướng:
  * Mọi màn hình bọc trong `SafeAreaView` (cạnh phù hợp với Header/TabBar của Expo Router).
  * Màn hình Chat & Form nhập liệu dùng `KeyboardAvoidingView` (`behavior={Platform.OS === 'ios' ? 'padding' : 'height'}`).
  * Danh sách dài (`Hộp thư`, `Tin nhắn`, `Danh bạ`, `Lead`, `Hoạt động`) dùng `FlatList` kèm `RefreshControl` (pull-to-refresh) và phân trang tải thêm (`onEndReached`).
