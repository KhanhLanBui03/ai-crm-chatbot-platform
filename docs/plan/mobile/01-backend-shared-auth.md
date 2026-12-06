# Giai đoạn 0: Mở rộng Auth ở Backend Dùng chung (`java-core`)

> Mục tiêu: Cho phép ứng dụng Mobile lưu và làm mới phiên đăng nhập an toàn bằng `expo-secure-store` qua API Gateway dùng chung, **không làm thay đổi hay giảm bảo mật của `web-dashboard`**.

---

## 1. Phân tích Hiện trạng Backend

Qua kiểm tra mã nguồn hiện tại trên nhánh `develop`:
1. **`gateway/src/main/resources/application.yml`:**
   * Route `java-core` nhận mọi đường dẫn `/api/v1/**` và chuyển tiếp `lb://java-core`.
   * RateLimiter mặc định: `replenishRate: 20`, `burstCapacity: 40`.
   * Client Mobile native (Android/iOS) **không chịu giới hạn CORS của trình duyệt**, nên không cần mở CORS chung ở Gateway cho Mobile.
2. **`java-core/src/main/java/com/thesis/crm/platform/controller/AuthController.java`:**
   * `POST /api/v1/auth/login` trả về `ApiResponse<KetQuaDangNhap>`, đồng thời gắn `refresh_token` vào `HttpOnly Cookie` (`Path=/api/v1/auth`, TTL 7 ngày).
   * `POST /api/v1/auth/refresh` hiện chỉ đọc `@CookieValue(name = "refresh_token", required = false) String refreshToken`.
   * `POST /api/v1/auth/logout` hiện chỉ đọc `@CookieValue(name = "refresh_token", required = false) String refreshToken`.
3. **Vấn đề trên Mobile:** `React Native` không tự quản lý `HttpOnly Cookie` bền vững qua nhiều lần đóng/mở ứng dụng như trình duyệt web. Do đó Mobile cần nhận `refreshToken` qua JSON khi đăng nhập và gửi lại qua JSON body khi `/auth/refresh` hoặc `/auth/logout`.
4. **Các API nghiệp vụ còn lại:** `/conversations/**`, `/contacts/**`, `/leads/**`, `/deals/**`, `/activities/**`, `/analytics/**`, `/tenant`, `/subscription`, `/usage`, `/me` đều xác thực thuần bằng header `Authorization: Bearer <JWT>` → **tái sử dụng 100%, không cần sửa**.

---

## 2. Các Thay đổi Bắt buộc trong `java-core`

### Bước 0.1 — Cập nhật `KetQuaDangNhap.java`
* Đường dẫn: `java-core/src/main/java/com/thesis/crm/platform/dto/KetQuaDangNhap.java`
* Mở rộng record thêm `refreshToken` có `@JsonInclude(Include.NON_NULL)` và giữ constructor 2 tham số để không làm vỡ test/caller cũ:

```java
package com.thesis.crm.platform.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record KetQuaDangNhap(
        String accessToken,
        NguoiDungHienTaiDto nguoiDung,
        String refreshToken
) {
    public KetQuaDangNhap(String accessToken, NguoiDungHienTaiDto nguoiDung) {
        this(accessToken, nguoiDung, null);
    }
}
```

### Bước 0.2 — Tạo DTO `RefreshTokenRequest.java`
* Đường dẫn: `java-core/src/main/java/com/thesis/crm/platform/dto/RefreshTokenRequest.java`

```java
package com.thesis.crm.platform.dto;

public record RefreshTokenRequest(String refreshToken) {}
```

### Bước 0.3 — Cập nhật `AuthController.java` & `AuthService.java`
* **Tại `AuthController.java`:**
  1. `login(...)`: Nhận thêm `@RequestHeader(name = "X-Client-Type", required = false) String clientType` và truyền vào `authService.dangNhap(request, response, clientType)` (hoặc giữ hàm cũ 2 tham số delegate sang 3 tham số với `null`).
  2. `refresh(...)`: Nhận thêm `@RequestBody(required = false) RefreshTokenRequest body`:
     ```java
     @PostMapping("/auth/refresh")
     public ResponseEntity<ApiResponse<TokenRefreshResult>> refresh(
             @CookieValue(name = "refresh_token", required = false) String cookieToken,
             @RequestBody(required = false) RefreshTokenRequest body) {
         String token = (cookieToken != null && !cookieToken.isBlank())
                 ? cookieToken
                 : (body != null ? body.refreshToken() : null);
         TokenRefreshResult result = authService.lamMoiToken(token);
         return ResponseEntity.ok(ApiResponse.ok(result));
     }
     ```
  3. `logout(...)`: Nhận tương tự cả Cookie lẫn optional `RefreshTokenRequest` body để xóa `auth:refresh:<token>` trên Redis khi Mobile đăng xuất:
     ```java
     @PostMapping("/auth/logout")
     public ResponseEntity<ApiResponse<Void>> logout(
             @CookieValue(name = "refresh_token", required = false) String cookieToken,
             @RequestBody(required = false) RefreshTokenRequest body,
             HttpServletResponse response) {
         String token = (cookieToken != null && !cookieToken.isBlank())
                 ? cookieToken
                 : (body != null ? body.refreshToken() : null);
         authService.dangXuat(token, response);
         return ResponseEntity.ok(ApiResponse.ok(null));
     }
     ```
* **Tại `AuthService.java` (`dangNhap`):**
  * Vẫn luôn tạo `refreshToken` và lưu `auth:refresh:<token>` vào Redis (TTL 7 ngày) + gắn Cookie như hiện tại.
  * Kiểm tra `"mobile".equalsIgnoreCase(clientType)`:
    * Nếu **đúng**: trả `new KetQuaDangNhap(accessToken, userInfo, refreshToken)`.
    * Nếu **không** (Web hoặc client khác): trả `new KetQuaDangNhap(accessToken, userInfo, null)` → nhờ `@JsonInclude(NON_NULL)`, JSON trả về cho Web **y hệt 100% hiện tại**, không làm lộ `refreshToken` trong JS của trình duyệt.

### Bước 0.4 — (Khuyến nghị) Kiểm tra `TokenRefreshResult` nếu cần gia hạn trượt
* Hiện tại `AuthService.lamMoiToken` chỉ tạo mới `accessToken` và giữ nguyên key `auth:refresh:<token>` trên Redis (hết hạn sau 7 ngày kể từ lần login). Mức này đã đủ dùng cho MVP. Không cần đổi `TokenRefreshResult(String accessToken)`.

---

## 3. Lưu ý Hạ tầng Mạng Khi Kết nối Điện thoại Thật

1. **Docker Compose (`docker-compose.yml`):** `gateway` đã publish cổng `"8080:8080"` trên tất cả interface (`0.0.0.0:8080`).
2. **Windows Firewall (trên máy chạy backend):** Khi test từ điện thoại thật qua cùng Wi-Fi, cần cho phép inbound TCP cổng `8080` (hoặc tạm cho phép mạng Private trên máy dev).
3. **Cổng kết nối theo môi trường:**
   * Android Emulator trên cùng máy: `http://10.0.2.2:8080`
   * iOS Simulator trên cùng macOS: `http://localhost:8080`
   * Điện thoại thật cùng Wi-Fi: `http://<IPv4-LAN-của-máy>:8080` (xem bằng `ipconfig` / `ifconfig`)
   * Điện thoại khác mạng (4G/Wi-Fi ngoài): URL HTTPS từ Cloudflare Tunnel (`cloudflared tunnel --url http://localhost:8080`) hoặc ngrok.

---

## 4. Kiểm chứng Giai đoạn 0

1. Chạy biên dịch & test hiện có của `java-core`:
   ```powershell
   mvn -f java-core/pom.xml test-compile
   ```
2. Viết bổ sung unit/integration test cho 3 kịch bản:
   * `POST /api/v1/auth/login` **không** có `X-Client-Type`: response JSON **không** chứa trường `refreshToken`, response header có `Set-Cookie: refresh_token=...`.
   * `POST /api/v1/auth/login` có header `X-Client-Type: mobile`: response JSON có `data.refreshToken` khác rỗng.
   * `POST /api/v1/auth/refresh` và `POST /api/v1/auth/logout` gửi `{ "refreshToken": "..." }` (không cần cookie) trả về `200 OK` và thu hồi phiên trên Redis thành công sau logout (gọi lại `/auth/refresh` bị `401`).
