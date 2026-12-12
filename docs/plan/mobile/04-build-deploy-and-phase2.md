# Giai đoạn 4: Cấu hình Build, Chạy Trên Điện Thoại Thật, Kiểm Thử & Phase 2

---

## 1. Cấu hình `app.json` (Hỗ trợ HTTP LAN khi Dev/Demo Nội bộ)

Mặc định Android (API 28+) và iOS (ATS) **chặn kết nối HTTP không mã hóa** (`http://192.168.x.x:8080`). Khi chạy demo bằng Docker nội bộ chưa gắn HTTPS, cần bật cho phép cleartext ở bản build nội bộ (`preview` / `dev`):

1. Cài thêm `expo-build-properties` nếu xuất file `.apk` / build native:
   ```powershell
   npx expo install expo-build-properties
   ```
2. Trong `mobile-app/app.json`:
   ```json
   {
     "expo": {
       "name": "AI CRM Chatbot",
       "slug": "ai-crm-mobile",
       "scheme": "aicrm",
       "version": "1.0.0",
       "orientation": "portrait",
       "userInterfaceStyle": "light",
       "ios": {
         "supportsTablet": true,
         "bundleIdentifier": "com.thesis.aicrm",
         "infoPlist": {
           "NSAppTransportSecurity": {
             "NSAllowsArbitraryLoads": true
           }
         }
       },
       "android": {
         "package": "com.thesis.aicrm",
         "usesCleartextTraffic": true
       },
       "plugins": [
         "expo-router",
         "expo-secure-store",
         [
           "expo-build-properties",
           {
             "android": {
               "usesCleartextTraffic": true
             }
           }
         ]
       ]
     }
   }
   ```
   > **Lưu ý bảo mật khi đưa lên Production thật:** Sau khi triển khai `gateway` sau domain HTTPS (Let's Encrypt / ALB / Cloudflare), chuyển `usesCleartextTraffic` và `NSAllowsArbitraryLoads` về `false`.

---

## 2. Cấu hình Đóng gói `eas.json` (Xuất `.apk` Cài Thẳng Android)

Tạo `mobile-app/eas.json`:
```json
{
  "cli": {
    "version": ">= 12.0.0"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      },
      "env": {
        "EXPO_PUBLIC_API_URL": "https://api.your-tunnel-or-server.example"
      }
    },
    "production": {
      "android": {
        "buildType": "app-bundle"
      }
    }
  }
}
```
> Nhờ có màn **Cấu hình máy chủ** ngay tại `login.tsx` và `more.tsx`, ngay cả khi bạn đã build sẵn file `.apk` bằng `eas build -p android --profile preview`, bạn vẫn có thể đổi địa chỉ IP LAN / Tunnel trực tiếp trên điện thoại mà không cần build lại `.apk`.

---

## 3. Hướng dẫn Chạy Thử trên Điện thoại Thật (3 Cách)

### Cách 1: Cùng Wi-Fi với Máy chạy Docker (Nhanh nhất để phát triển)
1. Bật backend Docker ở thư mục gốc repo: `docker compose up -d` (đảm bảo `gateway` lên healthy ở `:8080`).
2. Tìm IPv4 LAN của máy tính (Windows chạy `ipconfig`, ví dụ `192.168.1.25`).
3. Mở Firewall Windows cho cổng TCP `8080` (Private network).
4. Trên điện thoại cài app **Expo Go** (Google Play / App Store).
5. Tại `mobile-app/`:
   ```powershell
   npx expo start
   ```
6. Quét mã QR bằng Expo Go (Android) hoặc Camera (iOS).
7. Trên màn hình Đăng nhập của app, bấm **Cài đặt máy chủ** → nhập `http://192.168.1.25:8080` → bấm **Kiểm tra kết nối**.

### Cách 2: Điện thoại dùng 4G hoặc Khác Mạng Wi-Fi (Phù hợp đi bảo vệ KLTN ngoài trường)
1. Chạy backend tại máy cá nhân hoặc VPS.
2. Mở tunnel HTTPS cho cổng `8080`:
   ```powershell
   cloudflared tunnel --url http://localhost:8080
   ```
   *(sẽ sinh ra URL dạng `https://xxx-yyy.trycloudflare.com`)*
3. Nhập URL HTTPS đó vào mục **Cài đặt máy chủ** trên app Mobile (dùng tốt cả trên iOS và Android mà không cần cấu hình IP LAN hay cleartext).

### Cách 3: Đóng gói File `.apk` Cài Độc lập trên Android
```powershell
cd mobile-app
npx eas-cli login
npx eas-cli build -p android --profile preview
```
Tải file `.apk` từ link Expo cung cấp sau khi build xong và cài trực tiếp lên điện thoại Android.

---

## 4. Checklist Kiểm thử Nghiệm thu (Smoke Test E2E)

AI Agent hoặc người kiểm thử cần chạy đủ 10 ca sau trước khi bàn giao:

| # | Kịch bản kiểm thử | Kết quả mong đợi |
| :--- | :--- | :--- |
| 1 | Mở tab `Cài đặt máy chủ` → nhập URL `gateway:8080` → bấm `Kiểm tra kết nối` | Báo kết nối thành công (`200 /api/v1/plans`) |
| 2 | Đăng nhập tài khoản nhân viên (`POST /api/v1/auth/login` có `X-Client-Type: mobile`) | Nhận `accessToken` + `refreshToken`, vào thẳng Tab `Tổng quan` |
| 3 | Tắt hẳn app Mobile và mở lại | Tự khôi phục phiên qua `SecureStore` + `/api/v1/me`, không bắt đăng nhập lại |
| 4 | Kiểm thử `web-dashboard` đăng nhập sau khi sửa Giai đoạn 0 | Web vẫn hoạt động bình thường, JSON login không chứa `refreshToken` |
| 5 | Gửi tin nhắn từ `web-widget` (hoặc demo store) yêu cầu "Gặp nhân viên" | Badge đỏ Tab `Hộp thư` tăng số chờ; mở màn Hộp thư thấy hội thoại `PENDING_AGENT` |
| 6 | Nhân viên bấm **Tiếp nhận** trên Mobile và gửi câu trả lời | Bên `web-widget` nhận được tin nhắn của nhân viên sau tối đa 5 giây |
| 7 | Trên Mobile mở **Ngữ cảnh & Tóm tắt AI**, đóng hội thoại (`RESOLVED`) và bấm **Tóm tắt lại** | Hiện đủ 4 phần tóm tắt AI (`UC026`) |
| 8 | Đánh giá 👍 / 👎 câu trả lời của Bot ngay trong màn Chat Mobile | Gửi thành công `POST /ai-interactions/{id}/feedback` |
| 9 | Từ hội thoại bấm **Tạo Lead**, mở Tab `Bán hàng` → chuyển Lead thành Deal → đổi giai đoạn Deal | Dữ liệu đồng bộ 2 chiều ngay lập tức khi kiểm tra lại trên `web-dashboard` |
| 10 | Bấm **Đăng xuất** ở Tab `Thêm` | Xóa `SecureStore`, gọi `/auth/logout` thu hồi Redis key, quay về màn `login` |

---

## 5. Lộ trình Nâng cấp Phase 2 (Sau khi MVP Chạy Ổn)

1. **Thông báo đẩy (Push Notification khi có khách chờ `PENDING_AGENT`):**
   * Tạo migration mới trong `java-core` (`V141__user_device_tokens.sql`): bảng `platform.user_device_tokens (id, tenant_id, user_id, expo_push_token, platform, updated_at)` có bật RLS.
   * Thêm API `POST /api/v1/me/device-tokens` & `DELETE /api/v1/me/device-tokens`.
   * Trong `AssignmentService` / `WidgetService` khi hội thoại chuyển sang `PENDING_AGENT`, gửi thông báo bất đồng bộ tới `https://exp.host/--/api/v2/push/send` cho các nhân viên/admin đang kích hoạt của tenant đó.
   * Phía `mobile-app` dùng `expo-notifications` đăng ký token sau khi đăng nhập và deep-link thẳng vào `/conversations/[conversationId]` khi người dùng chạm thông báo.
2. **Realtime WebSocket STOMP:**
   * Khi `gateway` mở route `/ws/**` nối vào WebSocket endpoint của `java-core`, thay polling 5 giây ở `inbox.tsx` và `[id].tsx` bằng client STOMP (như `web-dashboard/src/api/realtime/ketNoi.ts`).
3. **Dark Mode & Offline Cache:**
   * Bổ sung theme tối theo `useColorScheme()` và lưu cache tạm danh sách hội thoại bằng AsyncStorage/React Query Persister.
