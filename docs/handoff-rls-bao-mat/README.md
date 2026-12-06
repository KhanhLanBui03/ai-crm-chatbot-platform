# Bàn giao: vá bảo mật RLS đa tenant (cổng quản trị + lõi RLS)

> **Viết cho:** một AI/lập trình viên khác sẽ tiếp tục công việc này. Người viết (Claude) đã sửa
> xong phần mã và compile xanh, nhưng **chưa kiểm trực tiếp trên stack đang chạy** và **chưa viết
> test tự động**. Tài liệu này đủ để tiếp nối mà không cần đọc lại toàn bộ hội thoại.
>
> Ngày: 06/12/2026. Nhánh: `chore/thanh-toan-sepay-va-cac-thay-doi-dang-lam`. Các thay đổi
> **chưa commit**.

## Trạng thái xác nhận (06/12/2026, sau khi viết tài liệu)

- ✅ Build lại java-core **xong, exit 0**. Container khởi động sạch: log ghi *"Started
  JavaCoreApplication in 56.8s"*, **không** lỗi bean → mọi đổi constructor wiring đúng.
- ✅ Flyway **đã áp V144** (`platform.flyway_schema_history` version 144, success = t).
- ✅ `GET /api/v1/me` không token → **401** (app sẵn sàng, chuỗi bảo mật chạy).
- ✅ Đã có test tự động `java-core/src/test/java/com/thesis/crm/security/RlsTenantIsolationIntegrationTest.java`
  (Testcontainers + Postgres thật, chạy bằng role runtime `crm_app` nên RLS có hiệu lực; ép
  `maximum-pool-size=2` để buộc tái dùng kết nối và chứng minh cờ admin không rò).
- ✅ **Test tự động ĐÃ CHẠY, XANH:** `Tests run: 6, Failures: 0, Errors: 0 — BUILD SUCCESS`
  (lệnh ở mục 5b). Gồm bài ép pool 2 kết nối chứng minh cờ `is_platform_admin` không sót lại
  trên kết nối sau khi transaction kết thúc.
- ✅ **Kiểm luồng chính trên stack thật ĐÃ CHẠY, XANH: 26/26 OK, 0 FAIL.** Gồm: `/me` giữ
  `roleCode=TENANT_ADMIN` qua 20 lượt xen kẽ request platform admin (finding #3 đã đóng) ·
  7 endpoint tenant qua 7 service khác nhau đều 200 · `/payments/orders` **200** (trước khi vá là
  500) · 5 cặp cổng admin đúng 200/403 · platform admin gọi endpoint tenant trả **403** ·
  token tenant A đọc contact của tenant khác bị chặn **404**.

⇒ Chỉ số §1.6 "rò rỉ dữ liệu giữa tenant = 0" lần đầu **đo được**, có bằng chứng kép
(kiểm đầu-cuối + test tự động), không còn là lập luận.

### Review 06/12/2026 — 1 lỗi nghiêm trọng đã vá sau khi bàn giao

- 🔴 **`PaymentServiceImpl`: 5 method tenant-facing thiếu `apply(tenantId)`** —
  `createOrder`/`getOrder`/`listOrders`/`cancelOrder`/`simulatePaid` đều `@Transactional` nhưng chỉ
  webhook gọi `tenantTransactionScope.apply()`. Vì filter đã gỡ ⇒ không còn ngữ cảnh ⇒
  `platform.current_tenant()` ném 42501 ⇒ **cả 5 endpoint thanh toán 500**
  (`platform.payment_transactions` bật **FORCE RLS**). **Đã vá.**
  *Bài học:* grep theo FILE thấy PaymentServiceImpl "đã dùng scope" (đúng, nhưng chỉ ở webhook) —
  phải soi theo **METHOD**. Khi rà tiếp các service khác, đếm số `apply()` so với số `@Transactional`.
- 🔴 **Lỗ phủ test:** bản test đầu không chạm endpoint thanh toán nào nên vẫn xanh dù luồng thanh
  toán đã vỡ. Đã thêm `/api/v1/payments/orders` vào `tenantPaths`.
- 🟡 **`AuthService.setRlsForUser()` đã sửa:** trước cấp cờ `is_platform_admin` chỉ vì
  `tenantId == null` (cổng thật `role == PLATFORM_ADMIN` nằm ở filter, đã gỡ). Nay kiểm tường minh
  `SecurityUtils.getCurrentRole()`, không phải PLATFORM_ADMIN mà thiếu tenant thì 403.
- 🟢 **Đã xoá `clearTenantContext()`/`clearPlatformAdminContext()`** — không còn ai gọi, và gọi
  giữa transaction sẽ xoá ngữ cảnh phần truy vấn còn lại (đúng hình lỗi webhook 06/12). **Đừng thêm lại.**
- ✅ **401 → 403 đã kiểm: an toàn.** Web (`axiosClient.ts:92`) và mobile (`client.ts:115`) chỉ làm
  mới token khi 401, nhưng token hết hạn vẫn trả 401 từ Spring Security (chưa tới `CurrentActor`).
  403 chỉ xảy ra khi đã đăng nhập hợp lệ mà không thuộc doanh nghiệp nào. Không ảnh hưởng refresh.

## 0. TL;DR — làm tiếp gì

1. ~~Build lại java-core rồi kiểm trực tiếp~~ — **XONG, xanh 26/26.**
2. ~~Viết test tự động chứng minh "0 rò tenant"~~ — **XONG, 6/6 pass.**
3. **Còn lại: báo người dùng để HỌ commit** (người dùng tự tạo PR — **đừng tự commit/push/stash**).

Mọi thay đổi mã nằm trong `thay-doi.patch` (cùng thư mục) — tự chứa, kể cả file migration mới.

### 5b. Lệnh đã dùng để chạy test (lặp lại được)

Máy này **không có maven cục bộ**; build chạy trong container. Chạy test tích hợp:

```bash
cd <gốc repo>
docker run --rm \
  -v "<gốc repo>:/repo" -v "$HOME/.m2:/root/.m2" \
  -v //var/run/docker.sock:/var/run/docker.sock \
  -e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal \
  -e TESTCONTAINERS_RYUK_DISABLED=true \
  --add-host host.docker.internal:host-gateway \
  -w /repo/java-core maven:3.9-eclipse-temurin-21 \
  mvn -B -o test -Dtest=RlsTenantIsolationIntegrationTest -DfailIfNoTests=false
```

**Ba cái bẫy đã mất thời gian vì chúng — đừng mắc lại:**

- **Phải mount GỐC repo**, không chỉ `java-core/`: test đọc `../scripts/init-db.sql`.
- **Đừng dùng goal `clean`** ở chế độ `-o`: `maven-clean-plugin` thiếu `plexus-utils` trong `.m2`
  nên hỏng. Cần dọn thì `rm -rf java-core/target` từ máy thật.
- **`TaskStop`/Ctrl-C KHÔNG giết container Docker.** Container maven cũ vẫn chạy và ghi đè cùng
  `target/` với lượt mới → kết quả vô nghĩa. Luôn
  `docker kill $(docker ps -q --filter ancestor=maven:3.9-eclipse-temurin-21)`.
- Khi kiểm qua gateway: **`/api/v1/me` trả 401 ngay cả khi java-core CHƯA lên** (gateway tự trả).
  Muốn biết java-core sẵn sàng thật thì xem `http://localhost:8081/actuator/health` = 200 **và**
  gateway không trả 503.

## 1. Vấn đề đang vá — 4 finding của review 05/12/2026

Cổng quản trị nền tảng `/api/v1/admin/**` và lõi cách ly tenant (RLS). Vi phạm chỉ số §1.6
"rò rỉ dữ liệu giữa tenant = 0".

| # | Finding | Trạng thái |
|---|---|---|
| 1 | **Cờ bỏ qua RLS rò ra pool kết nối.** `app.is_platform_admin='true'` (7 policy RLS dựa vào) và `app.tenant_id` đặt ở **mức SESSION** (`set_config(...,false)`), Hikari không reset khi trả kết nối → cờ sống sang request của tenant khác dùng lại kết nối. | **Gốc đã vá** ở lần này (xem mục 3–4). Phần "đặt cờ trước khi kiểm mật khẩu" đã vá 05/12. |
| 2 | **Cổng admin nhận cả `TENANT_ADMIN`.** | **Đã vá 05/12**, có sẵn trên nhánh: `SecurityConfig` dòng ~150 `requestMatchers("/api/v1/admin/**").hasRole("PLATFORM_ADMIN")`; hai hàm `kiemTraQuyenPlatformAdmin` chỉ nhận `PLATFORM_ADMIN`. |
| 3 | **Claim `role` trong token lúc đúng lúc sai.** `/me` (`layHoSoCuaToi`) đọc `findById` **trước khi** đặt ngữ cảnh, dựa vào filter (mức session, thường khác kết nối); hỏng thì nuốt lỗi → `tenantId=null` → coi nhầm là PLATFORM_ADMIN. | **Gốc đã vá** ở lần này (mục 3). |
| 4 | **`platform.current_tenant()` ném lỗi khi thiếu ngữ cảnh** (không trả NULL). | **Cố ý giữ** — fail-loud. Giờ mọi đường đều đặt ngữ cảnh nên không ném trong luồng thật. Đổi thành NULL sẽ che lỗi → KHÔNG đổi. |

## 2. Kiến trúc RLS (hiểu cái này trước khi sửa thêm)

- PostgreSQL RLS. Hàm `platform.current_tenant()` (migration V123) trả NULL khi
  `app.is_platform_admin='true'`, ném lỗi khi `app.tenant_id` chưa đặt, ngược lại trả tenant.
- **Luật 3 của CLAUDE.md:** `SET LOCAL app.tenant_id` phải nằm **trong cùng transaction** với truy
  vấn. `set_config(name, value, true)` = transaction-local (tự hết khi commit/rollback);
  `false` = session-level (sống qua pool → nguồn rò).
- Có **hai** cơ chế đặt ngữ cảnh:
  - `TenantTransactionScope.apply(tenantId)` — transaction-local, đúng. Đã dùng ở ~40 file.
  - `TenantContextExecutor` — trước đây session-level (sai), dùng bởi filter + 3 service admin/auth.
- `open-in-view: false`: filter chạy **ngoài** transaction, nên kết nối filter dùng để `set_config`
  thường **khác** kết nối service dùng để truy vấn → filter vừa không đáng tin, vừa rò.

## 3. Đã sửa gì (tóm tắt theo file)

Tất cả compile xanh (`mvn test-compile` trong container `maven:3.9-eclipse-temurin-21`, exit 0).

1. **`security/TenantContextExecutor.java`** — chuyển toàn bộ `set_config(...,false)` → `true`
   (transaction-local). Thêm chặn: gọi ngoài `@Transactional` thì ném `IllegalStateException`
   (fail-loud). ⇒ cờ không thể sống qua transaction → **đóng gốc finding #1**.
2. **`security/TenantRlsFilter.java`** — **gỡ sạch** việc đặt/dọn ngữ cảnh DB; giờ chỉ
   `filterChain.doFilter(...)`. Giữ lớp + bean để không đổi thứ tự chuỗi filter ở `SecurityConfig`.
   Giả mạo `X-Tenant-Id` vẫn vô hại (service lấy tenant từ JWT, không từ header).
3. **Bốn đường từng dựa vào filter → nay tự đặt ngữ cảnh trong transaction** (đóng gốc #3):
   - `platform/service/UserService.java` — thêm `TenantTransactionScope`, gọi `apply(tenantId)` đầu **cả 8** method `@Transactional`.
   - `platform/service/RoleService.java` — tương tự, 1 method.
   - `platform/service/impl/SubscriptionServiceImpl.java` — tương tự, 5 method (`getPlans` chỉ apply khi `tenantId != null` vì có thể gọi không tenant; `subscription_plans` không có RLS).
   - `platform/controller/AuthController.java` + `platform/service/AuthService.java` — `/me` giờ nhận `tenantId` từ JWT; `layHoSoCuaToi(userId, tenantId)` gọi `setRlsForUser(tenantId)` **trước** khi đọc, bỏ nhánh suy ra tenant từ `findById`.
4. **401 → 403 cho admin nền tảng gọi endpoint tenant** (việc phụ cùng đợt, không thuộc 4 finding):
   `security/CurrentActor.requireTenantId()` — có `userId` mà thiếu tenant → **403**; không có gì → **401**. `SubscriptionServiceImpl`, `PaymentServiceImpl`, `TenantServiceImpl`, `UserController` gom về gọi chung `CurrentActor`.
5. **Migration mới `db/migration/V144__...lead_scores.sql`** — thêm nhánh bỏ qua RLS cho
   PLATFORM_ADMIN trên `sales.lead_scores` (lỗ sót của V113 giống hệt `metrics_daily` đã vá ở V143).
   **Đã áp thẳng vào DB đang chạy** bằng `ALTER POLICY`; Flyway sẽ ghi vào lịch sử khi java-core khởi động lại (chạy lại `ALTER` giống hệt là vô hại).

## 4. Vì sao an toàn (lý luận, CHƯA kiểm runtime)

- 3 service admin/auth gọi `setPlatformAdminContext()` đều **bên trong** `@Transactional` → transaction-local chạy đúng, tự xoá khi commit → cờ không rò.
- Mọi đường đọc bảng RLS đều đặt ngữ cảnh trong transaction: ~40 file qua `TenantTransactionScope`, `AuthService` tự đặt từng method, cộng 4 đường vừa vá. `InternalTokenFilter` (gọi `/internal/*`) không đặt tenant — service của nó tự gọi `TenantTransactionScope.apply()` (đã xác nhận trong comment lớp đó).
- **Rủi ro còn lại cần kiểm:** có thể còn đường đọc bảng RLS nào đó chưa đặt ngữ cảnh mà trước đây "may nhờ filter". Sau thay đổi, đường như vậy sẽ **500 to tiếng** (vì `current_tenant()` ném), KHÔNG rò âm thầm — nên kiểm runtime sẽ lộ ngay. Đó là lý do bắt buộc mục 5.

## 5. Checklist kiểm trực tiếp (BẮT BUỘC)

Stack chạy bằng `docker compose`; gateway ở `:8080`. Tài khoản seed:
`admin@platform.vn` (scope PLATFORM) và `admin@nganha.vn` (TENANT, tenant_id
`d1000000-0000-4000-8000-000000000001`). Mật khẩu seed: xem `V120__seed_platform_admin.sql`;
hàm đặt lại ở `V122__ham_reset_password_security_definer.sql`.

- [ ] java-core khởi động OK, log Flyway áp V144 thành công (`docker compose logs java-core | grep -i flyway`).
- [ ] **Finding #3 — claim role ổn định:** đăng nhập `admin@nganha.vn` rồi gọi `/api/v1/me` **≥ 30 lần liên tiếp kể cả ngay sau khởi động lạnh**; `roleCode` phải luôn là `TENANT_ADMIN`, KHÔNG lần nào ra `AGENT`/`PLATFORM_ADMIN`. (Trước đây lúc đúng lúc sai.)
- [ ] **Cổng admin:** token `admin@platform.vn` → 5 endpoint `/api/v1/admin/**` trả 200, đọc được đủ 14 doanh nghiệp. Token `admin@nganha.vn` → tất cả 403.
- [ ] **Endpoint tenant:** token tenant → `/me`, conversations, contacts, documents, leads, subscription đều 200. Platform admin gọi endpoint tenant → **403** (không phải 401/404).
- [ ] **Dò chéo tenant (quan trọng nhất):** chạy nhiều request song song của hai tenant khác nhau xen kẽ; mỗi tenant chỉ được thấy dữ liệu của mình. Kiểm có connection nào còn giữ `app.is_platform_admin`/`app.tenant_id`: sau một loạt request, mở psql và `SHOW app.is_platform_admin` trên vài connection pool phải rỗng (hoặc đơn giản: không tenant nào đọc được dữ liệu tenant khác).
- [ ] Hồi quy: lượt chat widget vẫn trả lời có trích dẫn; mời/sửa/xoá người dùng (UserService) chạy OK; đổi gói (SubscriptionServiceImpl) OK.

## 6. Việc còn lại sau khi kiểm xanh

1. **Test tự động "0 rò tenant"** (chưa có) — ít nhất một integration test: set ngữ cảnh tenant A,
   ghi 1 dòng; set tenant B, khẳng định không đọc được dòng của A; và một test khẳng định sau khi
   một transaction platform-admin kết thúc, connection kế tiếp KHÔNG còn `is_platform_admin`.
   Đây là bằng chứng cho chỉ số §1.6.
2. Báo người dùng để **họ** commit (tiếng Việt không dấu, giải thích *vì sao*). **Không tự commit/push/stash.**
3. (Tuỳ chọn) rà thêm các controller khác xem còn đường đọc RLS nào chưa đặt ngữ cảnh — mục 4 "rủi ro còn lại".

## 7. Ràng buộc phải giữ (CLAUDE.md)

- `tenant_id` LUÔN từ JWT đã xác thực, không bao giờ từ body/query/path/header.
- `SET LOCAL app.tenant_id` trong CÙNG transaction với truy vấn (đã theo đúng).
- Không commit secret (`.env`, `docker-compose.override.yml`). Không đụng `data/annotations/dev_b.csv`,
  tập đóng băng, `artifacts/DATA_HASHES.txt`.
- Tài liệu/comment/commit tiếng Việt; định danh trong code không dấu.
- java-core mới dùng JPA entity; native SQL chỉ khi JPA không làm được.
