# Thiết kế dữ liệu — giải thích để bảo vệ

Trang ôn tập cho phần CSDL của `java-core` (CRM). Mọi thứ ở đây truy được về code và migration trong repo;
con số đếm trên CSDL chạy thật ngày 09/10/2026.

---

## 1. Bức tranh chung

| | |
|---|---|
| CSDL | PostgreSQL 16, một CSDL `thesis_crm` dùng chung cho mọi doanh nghiệp (multi-tenant) |
| Số bảng nghiệp vụ | **29**, chia 4 schema: `platform` 11 · `engagement` 9 · `sales` 7 · `analytics` 2 |
| Tạo bảng bằng | **Flyway migration** `java-core/src/main/resources/db/migration/V101…V134` |
| Đọc/ghi bằng | 9 bảng qua JPA `@Entity` (tài khoản, gói cước…) · 20 bảng qua **SQL tường minh** (`NamedParameterJdbcTemplate`) |
| Cách ly doanh nghiệp | 3 lớp: lọc `tenant_id` trong SQL · **Row-Level Security** của PostgreSQL · khoá ngoại kép `(id, tenant_id)` |

Ví dụ đời thường: một **chung cư** (CSDL) có nhiều **căn hộ** (doanh nghiệp). Mọi căn dùng chung thang máy,
điện nước (bảng), nhưng chìa khoá căn nào chỉ mở được căn đó.

---

## 2. Vì sao dùng SQL tường minh thay vì JPA Entity cho phần nghiệp vụ

**Bảng không do Entity tạo ra.** Bảng sinh từ file migration; Entity chỉ là *một cách* để Java đọc/ghi bảng.
Không có Entity thì bảng vẫn có và chức năng vẫn chạy — code nằm ở các file `*Repository.java`.

Ba lý do chọn SQL tường minh cho 20 bảng nghiệp vụ (lead, deal, hoạt động, hội thoại, tin nhắn, phân công…):

1. **Nhìn là kiểm được cách ly doanh nghiệp.** Câu nào cũng có `WHERE tenant_id = :t`, và `:t` chỉ lấy từ
   tài khoản đã đăng nhập — không bao giờ từ dữ liệu người dùng gửi lên. Với JPA, câu SQL sinh ngầm; muốn chắc
   nó lọc đúng phải đọc cấu hình ở chỗ khác.
2. **Nhiều truy vấn vượt quá sức JPA viết gọn.** Ví dụ:
   - Phễu deal: tổng giá trị theo từng giai đoạn (`GROUP BY`).
   - Hộp thư: sắp hội thoại theo độ gấp rồi thời gian chờ.
   - Phân công nhân viên: khoá `pg_advisory_xact_lock` để hai chuyển giao cùng lúc không giao trùng người.
   - Ghi xong lấy lại id ngay bằng `RETURNING`.
3. **Không có câu SQL "ngầm".** JPA dễ sinh lỗi N+1 (tải 50 lead lại chạy thêm 50 câu lấy khách). SQL tường minh
   chạy đúng những gì đọc thấy trong code.

**Giữ JPA cho 9 bảng cũ** (`Tenant`, `User`, `Role`, `UserRole`, `SubscriptionPlan`, `TenantSubscription`,
`UsageRecord`, `OutboxEvent`, `Contact`): phần này đơn giản, đã chạy ổn từ đầu — viết lại chỉ thêm rủi ro.

**Mặt trừ (nói thẳng nếu bị hỏi):** code dài hơn vì phải tự ánh xạ cột → biến Java; dự án trộn hai kiểu.

---

## 3. Row-Level Security (RLS) hoạt động thế nào

RLS là tính năng của PostgreSQL: **mỗi câu truy vấn tự bị gắn thêm điều kiện lọc**, kể cả khi lập trình viên
quên viết `WHERE tenant_id`. Đây là lớp chặn cuối cùng ở tầng CSDL.

### Bốn mảnh ghép

```
① Đăng nhập → JWT chứa tenant_id
      ↓
② Mỗi request: TenantTransactionScope.apply(tenantId)
      → SELECT set_config('app.tenant_id', '<uuid>', true)    -- true = SET LOCAL, chỉ trong transaction này
      ↓
③ PostgreSQL đọc biến đó qua hàm platform.current_tenant()   (V112, sửa ở V123)
      ↓
④ Policy trên từng bảng:  USING (tenant_id = platform.current_tenant())
                          WITH CHECK (tenant_id = platform.current_tenant())
      → SELECT chỉ thấy dòng của doanh nghiệp mình; INSERT/UPDATE sai tenant bị từ chối
```

### Ba chi tiết dễ sai — và dự án xử lý ra sao

| Chi tiết | Nếu làm sai | Dự án làm |
|---|---|---|
| `ENABLE` mà quên `FORCE` | Chủ bảng vẫn đọc hết mọi doanh nghiệp | V112 bật **cả `ENABLE` lẫn `FORCE`** cho từng bảng |
| Ứng dụng chạy bằng tài khoản chủ bảng | Chủ bảng **bỏ qua RLS** | Runtime dùng role **`crm_app`** — không phải chủ bảng; migration chạy bằng `crm_owner` |
| Đặt biến ở mức phiên (`SET`) | Kết nối trong pool được tái sử dụng → request sau mang nhầm tenant của request trước | `set_config(..., true)` = **`SET LOCAL`**, đặt **trong cùng transaction**, hết transaction là mất. Gọi ngoài transaction thì `apply()` ném lỗi ngay |

Thiếu `app.tenant_id` thì `current_tenant()` **ném lỗi** chứ không trả "mọi tenant" — hỏng thì hỏng an toàn
(fail-closed).

### Lớp thứ ba: khoá ngoại kép

Khoá ngoại nối qua **cặp** `(id, tenant_id)`, ví dụ trong V108:

```sql
CONSTRAINT fk_leads_contact FOREIGN KEY (contact_id, tenant_id) REFERENCES engagement.contacts (id, tenant_id)
```

Nên **không thể** tạo lead của doanh nghiệp A trỏ tới khách của doanh nghiệp B — CSDL từ chối ngay, dù code có lỗi.

### Kiểm chứng bằng test

Test tích hợp chạy trên **PostgreSQL thật** (Testcontainers), không dùng CSDL giả. Ví dụ
`LeadIntegrationTest.cachLy_doanhNghiepKhacKhongThayKhongSuaDuoc`: doanh nghiệp B gọi API đọc/sửa lead của A
→ không thấy, không sửa được. `TenantTransactionScopeIntegrationTest` kiểm riêng cơ chế `SET LOCAL`.

---

## 4. Câu hỏi giảng viên hay hỏi

**H: Vì sao một CSDL chung cho mọi doanh nghiệp, không phải mỗi doanh nghiệp một CSDL?**
Đ: Hàng trăm doanh nghiệp nhỏ thì mỗi nơi một CSDL rất tốn tài nguyên và khó nâng cấp (phải chạy migration hàng
trăm lần). CSDL chung + cột `tenant_id` + RLS là mô hình phổ biến cho SaaS cỡ SME; đổi lại phải cách ly chặt —
nên có 3 lớp ở mục 3.

**H: Lỡ lập trình viên quên `WHERE tenant_id` thì sao?**
Đ: RLS vẫn chặn. Câu SQL quên lọc vẫn chỉ thấy dữ liệu doanh nghiệp đang đăng nhập, vì policy gắn điều kiện ở tầng
CSDL. Đó là lý do có hai lớp chứ không chỉ một.

**H: Sao không dùng JPA Entity cho tất cả?**
Đ: Mục 2 — kiểm soát `tenant_id` tường minh, truy vấn phức tạp, tránh N+1. Phần đơn giản thì vẫn dùng JPA.

**H: `tenant_id` lấy từ đâu? Người dùng sửa request được không?**
Đ: Chỉ từ JWT đã xác thực. API không nhận `tenant_id` từ body, query hay đường dẫn — có gửi lên cũng bị bỏ qua.

**H: Bảng được tạo thế nào? Đổi cấu trúc thì làm sao?**
Đ: Flyway migration, mỗi thay đổi là một file mới đánh số tăng dần (`V101`…`V134`). Flyway ghi file nào đã chạy
vào `flyway_schema_history`, mỗi file chạy đúng một lần — **không sửa file cũ**, chỉ thêm file mới. Nhờ vậy máy nào
chạy lên cũng ra cùng một cấu trúc, và xem được lịch sử thay đổi.

**H: Xoá một khách hàng thì dữ liệu liên quan ra sao?**
Đ: Tuỳ quan hệ, khai rõ trong khoá ngoại:
- Khách **còn hội thoại, lead hoặc deal** → CSDL **chặn xoá** (V107, V108) — không để mất lịch sử bán hàng vì một
  cú bấm nhầm.
- Ghi chú, thẻ, hoạt động gắn với khách → xoá theo (`ON DELETE CASCADE`).
- Lead/hoạt động trỏ tới một hội thoại đã xoá → chỉ cột đó về `NULL` (V132 sửa để không xoá nhầm cả `tenant_id`).

Yêu cầu xoá dữ liệu cá nhân của khách đi theo quy trình riêng, ghi ở bảng `platform.data_erasure_requests`.

**H: Sao có hai bảng `processed_events`?**
Đ: Chống xử lý trùng sự kiện Kafka: sự kiện có thể được gửi lại; trước khi xử lý, kiểm id đã có trong bảng chưa.
Mỗi bên tiêu thụ (analytics, ai) giữ bảng riêng của mình.

**H: Lịch sử thay đổi được lưu ở đâu?**
Đ: `platform.audit_logs` ghi ai làm gì, lúc nào; không chép dữ liệu cá nhân vào đó. Riêng deal có
`sales.deal_stage_history` lưu mỗi lần chuyển giai đoạn và thời gian nằm ở giai đoạn trước — dùng cho thống kê phễu.

**H: Một khách có nhiều lead cùng lúc được không?**
Đ: Không — chỉ một lead **đang mở**. Ép ở tầng CSDL bằng chỉ mục duy nhất có điều kiện (V132):
`UNIQUE (tenant_id, contact_id) WHERE status IN ('NEW','CONTACTED','QUALIFIED')`. Hai nhân viên bấm cùng lúc
thì một người nhận lỗi 409, không sinh lead trùng.

---

## 5. Khi được yêu cầu "show DB"

1. **Sơ đồ:** DBeaver → kết nối `localhost:5433`, CSDL `thesis_crm` → chuột phải schema `sales` → *View Diagram*.
2. **Dữ liệu thật:** tạo một lead trên dashboard → mở `sales.leads` trong DBeaver → F5 → thấy dòng vừa tạo.
3. **RLS chạy thật** (gây ấn tượng nhất). Phải đăng nhập bằng **`crm_app`** — đăng nhập `crm_owner` thì thấy hết,
   vì `crm_owner` là superuser của container Postgres và superuser bỏ qua RLS kể cả khi `FORCE`. Đó cũng chính là lý
   do ứng dụng chạy bằng `crm_app`. Vào bằng lệnh (trong container không hỏi mật khẩu):
   ```
   docker exec -it crm-postgres psql -U crm_app -d thesis_crm
   ```
   ```sql
   BEGIN;
   SELECT set_config('app.tenant_id', '<uuid doanh nghiệp A>', true);
   SELECT count(*) FROM sales.leads;      -- chỉ lead của A
   ROLLBACK;
   ```
   Đổi sang uuid doanh nghiệp B → số khác. Không đặt biến → báo lỗi *"Chưa đặt app.tenant_id…"*, không trả dòng nào
   (đã chạy thử 10/10). Trước buổi bảo vệ, tạo vài lead ở **hai** doanh nghiệp để thấy rõ hai con số khác nhau —
   hiện CSDL máy Dev B mới có lead của một doanh nghiệp.
4. **Migration:** mở thư mục `db/migration/`, chỉ `V112__enable_rls.sql` (bật RLS) và `V108` (khoá ngoại kép).
