# Ghi chú cho Dev A — việc cần biết và cần làm (cập nhật 06/10/2026, Ngày 16)

> Dev B viết. Đọc mục **1** (5 phút) là đủ biết phải làm gì; các mục sau là chi tiết để tra khi cần.
> Còn **5 ngày tới M3 (11/10)**.

---

## 1. Việc của bạn — xếp theo độ gấp

| # | Việc | Vì sao gấp | Tốn |
|---|---|---|---|
| 0 | **Đưa UC018/UC019 vào `develop`** — xem mục 1b | Bảng tiến độ ghi "Hoàn thành" nhưng code **chưa vào `develop`**: ai kéo `develop` về chạy đều không có nạp tài liệu. Có **trùng số migration V116** sẽ làm Flyway dừng khởi động | 1–2 giờ |
| 1 | **Review + merge PR `feat/uc009-uc010-web-widget`** vào `develop` | Có sửa **phần dùng chung** (gateway, SecurityConfig, AuditLogWriter, hợp đồng) — cần bạn xem trước khi merge | 30 phút |
| 2 | **Gán nhãn Kappa:** `python scripts/label_intents.py dev_a` (200 câu, gõ phím 1–7) | Chỉ số Kappa của UC022 đang **chờ duy nhất phần này**. Gán **độc lập**, đừng mở `dev_b.csv` | ~1 giờ |
| 3 | **Sau khi #0 xong: cùng Dev B nối UC023 RAG** vào kho tài liệu đã nạp | Hiện chatbot **chưa trả lời được câu hỏi theo tài liệu** (hỏi "gói Pro giá bao nhiêu" → AI hỏi lại). Chặn luôn bài đo tải hỗn hợp và recall@5 | bàn sau |
| 4 | **Cho `widget.js` chạy được trong docker-compose** (mục 4.3) | Container `web-widget` đang chạy *vite dev* → không phục vụ `/widget.js` → mã nhúng sinh ra từ dashboard trỏ vào file không tồn tại | 30 phút |
| 5 | **Trả lời 4 câu hỏi ở mục 6** | Dev B đang chờ để làm tiếp UC012/UC013 | 10 phút |

### 1b. UC018/UC019: đã làm xong nhưng còn nằm ngoài `develop` (Dev B kiểm ngày 06/10)

| Kiểm | Kết quả |
|---|---|
| Code nằm ở đâu | `feat/uc019-phan-tich` (đã chứa luôn `feat/uc018-upload`) — **27 commit chưa vào `develop`**, commit cuối 27/09 |
| `develop` hiện có gì | `ai-service/src/worker/main.py` vẫn `raise NotImplementedError`; `src/ai/rag/ingest/` chỉ có `__init__.py` |
| Thử merge vào `develop` (`git merge-tree`, không đổi gì) | **Xung đột 17 file** — vì `develop` đã nhận UC016, UC017, platform-admin từ sau 27/09 |

**⚠️ Trùng số migration — phải sửa trước khi merge:**

```
develop:               V116__ham_kiem_tra_email_dang_ky.sql      (commit b09ee21, 27/09)
feat/uc019-phan-tich:  V116__han_muc_moc_canh_bao_va_chan.sql   (của bạn)
```

Flyway gặp hai migration cùng số là **dừng ngay khi java-core khởi động** ("Found more than one migration
with version 116"). Đổi tên migration của bạn sang số trống kế tiếp. `develop` + nhánh widget đã dùng tới
**V127**, nên dùng **V128** (nếu PR widget merge trước) — hai bên chốt số trước khi merge để khỏi trùng lần nữa.
CSDL nào đã lỡ chạy V116 của bạn thì phải sửa bảng `flyway_schema_history` hoặc dựng lại CSDL.

**File xung đột (17):** `ai-service/src/ai/{inference/clients.py, schemas.py, service.py}`,
`ai-service/src/api/{main.py, v1/router.py}`, `ai-service/tests/unit/test_inference_clients.py`,
`docker-compose.yml`, `docs/adr/README.md`, `docs/contracts/README.md`, `scripts/create-topics.sh`,
`java-core/…/GlobalExceptionHandler.java`, `TenantSubscription.java`, `UsageRecord.java`,
`TenantSubscriptionRepository.java`, `UsageRecordRepository.java`, `security/SecurityConfig.java`,
`application.yml`.

Đề xuất thứ tự: (1) merge `develop` mới nhất VÀO nhánh của bạn, giải xung đột ở máy bạn; (2) đổi số V116;
(3) chạy `mvn -B test` + `python -m pytest ai-service/tests/unit` cho xanh; (4) mở PR vào `develop`.
Hai file Dev B sửa nhiều nhất trong số đó là `clients.py` (dùng chung `AsyncClient`, commit `498733e`) và
`SecurityConfig.java` (thêm đường widget) — giải xung đột thì **giữ cả hai phía**, cần thì gọi Dev B.

---

## 2. Dev B đã làm gì (để bạn không làm trùng)

| UC | Trạng thái | Nhánh / PR |
|---|---|---|
| UC022 Router ý định + guardrails + `/v1/ai/chat` | Đã merge | PR #11, #12 |
| UC016 Danh bạ (tìm không dấu, đồng ý NĐ13) | Đã merge | PR #13 |
| UC017 Ghi chú + gắn thẻ | Đã merge | `feat/uc017-ghi-chu-the` |
| **UC009 Nhúng Web Widget + UC010 Khách gửi tin** | **Đã push, CHƯA merge** | `feat/uc009-uc010-web-widget` |

Kế tiếp Dev B định làm **UC012 + UC013 (Hộp thư, nhân viên trả lời)** — xem câu hỏi 6.1 nếu bạn đã/đang làm phần này.

Tài liệu đầy đủ UC009/UC010 (kỹ thuật, hướng dẫn chạy, ảnh): `docs/GIAI-THICH-UC009-UC010-WEB-WIDGET.docx`.

---

## 3. Những chỗ đụng phần dùng chung — cần bạn review

### 3.1. Bảo mật (quan trọng nhất)

| File | Thay đổi | Lý do |
|---|---|---|
| `gateway/…/security/SecurityConfig.java` | Thêm `/api/v1/widget/**` vào chuỗi **công khai** (không đòi JWT) | Khách vãng lai không đăng nhập |
| `java-core/…/security/SecurityConfig.java` | Thêm `/api/v1/widget/**` vào chuỗi công khai + **CORS mở mọi Origin** chỉ cho đường này | Widget chạy trên tên miền bất kỳ; tên miền được phép kiểm ở máy chủ, không dùng cookie |
| *(từ UC016, đã merge)* `TokenRelayGatewayFilter` | Xoá `X-Tenant-Id` do client tự gửi; `TenantRlsFilter` ưu tiên JWT | Trước đó gửi `X-Tenant-Id` giả là đổi được tenant |

**Đường công khai không mở lỗ tenant:** tenant lấy từ `widget_key` (tra bằng hàm SECURITY DEFINER
`resolve_widget_key`) rồi ghi vào **token phiên ký HMAC bằng khoá riêng** (`WIDGET_TOKEN_SECRET`) —
cố ý KHÔNG dùng khoá RSA của JWT nhân viên, nếu không token của khách gọi được API nhân viên.
Mọi giao dịch vẫn `TenantTransactionScope.apply()` trước truy vấn đầu tiên.

### 3.2. Code dùng chung

- `AuditLogWriter` thêm `recordSystemAction(tenantId, action, entityType, entityId, severity, data)` —
  ghi `actor_type = 'SYSTEM'` (dùng cho `WIDGET_ORIGIN_REJECTED`). Hàm cũ không đổi.
- `EngagementIntegrationTestBase` (lớp nền test) giờ bật thêm **Redis container** và **`FakeAiServer`**
  (ai-service giả bằng HttpServer của JDK). Test của bạn kế thừa lớp này vẫn chạy bình thường.

### 3.3. Migration mới (dải V1xx)

| Migration | Nội dung |
|---|---|
| V124 | (UC016) gỡ UNIQUE email/phone, cột đồng ý NĐ13, `search_text` + hàm `engagement.fold_vi` |
| V125 | (UC017) ghi chú: `conversation_id`, `deleted_at`, `edited_at`; thẻ chống trùng không dấu; trigger `usage_count` |
| V126 | `engagement.messages.metadata jsonb` — lưu trích dẫn của câu AI |
| V127 | Chỉ mục duy nhất: **mỗi doanh nghiệp một `WEB_WIDGET`** |

Số kế tiếp còn trống: **V128** — xem cảnh báo trùng V116 ở mục 1b.

⚠️ Đã kiểm trên Postgres tạm, **chưa chạy lên `crm-postgres` chung của nhóm** — bạn chạy khi merge.

### 3.4. Hợp đồng `docs/openapi/dashboard-api.yaml` (contract-first — báo bạn ở đây)

- Thêm `POST /api/v1/widget-config` (sinh mã nhúng), `POST /api/v1/widget-config/test-chat` (thử chatbot),
  mã 404 cho `GET /widget-config` khi chưa có widget, ràng buộc cho `PUT`.
- Sửa mô tả: **CSDL không có bảng `widget_configs`** — cấu hình widget nằm trong `engagement.channels.config`.
- Thêm `PLATFORM_ADMIN` vào `MaVaiTro` và trường `scope` vào người dùng hiện tại: commit `b09ee21` từng
  **sửa tay `api-schema.d.ts`** nên mỗi lần `npm run gen:api` hai trường này bị xoá, typecheck đỏ.
  **Từ giờ sửa YAML rồi mới `gen:api`, đừng sửa file sinh.**

---

## 4. java-core giờ GỌI ai-service — chỗ hai làn chạm nhau

### 4.1. Cách gọi

```
POST http://ai-service:8000/v1/ai/chat          (mạng nội bộ, KHÔNG qua gateway)
Header: X-Tenant-Id: <tenant từ token đã ký>    X-Trace-Id
Body:   {conversation_id, message, history: [{role: user|assistant, content}] (≤ 10), metadata: {channel: "WEB_WIDGET"}}
Chờ tối đa 10 s (AI_CHAT_TIMEOUT). Lỗi / quá giờ → hội thoại PENDING_AGENT, lý do LLM_ERROR.
```

Code: `java-core/…/engagement/widget/AiChatClient.java`. Đọc `answer`, `citations[].document_id/title/snippet`,
`route`, `refused`, `handoff` — đúng `ChatResponse` trong `ai-service/src/ai/schemas.py`.

### 4.2. Ba giả định — nếu bạn đổi ở ai-service thì báo Dev B

1. **`handoff = true` chỉ đến từ nhánh `HANDOFF` và `TOOL_CALL`** (`router.py` `BRANCH_TO_ROUTE`) — tức
   khách *chủ động* cần người. java-core ghi lý do `CUSTOMER_REQUEST` (hoặc `NO_GROUNDING` nếu `refused`).
   Nếu bạn thêm chuyển giao vì độ tin cậy thấp thì cần thêm trường lý do vào `ChatResponse`.
2. **Khung thử chatbot gửi `conversation_id` NGẪU NHIÊN, không có trong CSDL** (cuộc thử không lưu gì).
   Nếu ai-service ghi `ai.ai_interactions` theo `conversation_id` thì **đừng đặt khoá ngoại** (đúng ADR-0002).
3. **Tenant đi bằng header `X-Tenant-Id`** — ai-service bắt buộc có (`deps.py`), thiếu thì lỗi ngay.

### 4.3. Biến môi trường mới của java-core

| Biến | Mặc định | Cần làm trong `docker-compose.yml` |
|---|---|---|
| `AI_SERVICE_URL` | `http://ai-service:8000` | Không cần — tên service trong compose khớp sẵn |
| `AI_CHAT_TIMEOUT` | `10s` | Không cần |
| `WIDGET_TOKEN_SECRET` | chuỗi dev (≥ 32 byte) | **Môi trường thật phải đặt chuỗi ngẫu nhiên mạnh** |
| `WIDGET_SCRIPT_URL` | `http://localhost:5174/widget.js` | **Cần sửa** cùng việc #4 ở mục 1 |
| `WIDGET_PUBLIC_API_URL` | `http://localhost:8080` | Địa chỉ gateway mà trình duyệt KHÁCH truy cập được |

**Việc #4 cụ thể:** `web-widget/Dockerfile` đang `npm run dev` → chỉ phục vụ `/src/main.ts`. Cần
`npm run build` rồi phục vụ `dist/widget.js` tĩnh (vd. `vite preview`, nginx, hoặc qua gateway), sau đó đặt
`WIDGET_SCRIPT_URL` trỏ vào đó. Chạy dev trên máy thì không cần — trang demo `localhost:5174/?key=…` nạp
thẳng mã nguồn.

---

## 5. Quy ước trạng thái hội thoại mà widget đang dựa vào

Khi làm UC012–UC015, giữ đúng các điều này thì widget chạy đúng mà không phải sửa:

| Trạng thái | Ai đặt | Widget làm gì |
|---|---|---|
| `BOT_HANDLING` | java-core khi mở hội thoại | Gọi AI cho mỗi tin khách |
| `PENDING_AGENT` + `handover_reason` | java-core khi chuyển giao | KHÔNG gọi AI; hỏi tin mới 5 s/lần |
| `AGENT_HANDLING` | **UC015 (gán hội thoại)** | KHÔNG gọi AI; hỏi tin mới 5 s/lần |
| `RESOLVED` / `CLOSED` | UC012/UC013 | Tin kế tiếp của khách mở **hội thoại mới** |

- Tin nhân viên trả lời phải ghi `engagement.messages` với `sender_type = 'AGENT'`, `direction = 'OUTBOUND'`,
  `sender_user_id` = nhân viên → widget tự hiện ở lần hỏi kế tiếp (`GET /api/v1/widget/messages?after=`).
- Nhân viên nhận hội thoại trong lúc AI đang nghĩ → câu AI về muộn **bị bỏ** (đã có test).
- Hội thoại im lặng **> 24 giờ** → tin kế tiếp mở hội thoại mới (cùng hồ sơ khách). Mỗi hội thoại mới
  `+1` vào `usage_records` metric `CONVERSATION`.

---

## 6. Câu hỏi cần bạn trả lời

1. **UC012/UC013 (Hộp thư):** bạn đã/đang làm phần nào chưa? Nếu chưa, Dev B làm — bạn chỉ cần review.
2. **`SecurityUtils.isTenantAdmin()` đang trả `true` cho cả `PLATFORM_ADMIN`.** Hiện chưa hại (platform admin
   không có `tenant_id` nên bị chặn ở `requireTenantId()`), nhưng dễ thành lỗ hổng. Đồng ý tách thành
   `isTenantAdmin()` (chỉ `TENANT_ADMIN`) + `isPlatformAdmin()` không? Code này của bạn nên Dev B chưa tự sửa.
3. **Bộ topic Kafka: 9 (ADR-0017) hay 14 (`scripts/create-topics.sh`)?** Hai nơi đang lệch. Widget hiện
   *không* phát sự kiện "tin nhắn mới" vì 9 topic chính thức không có topic này.
4. **Ranh giới `ai-service/src/ai/orchestrator/turn.py`** (Dev B viết) với node guard LangGraph bạn làm ở
   Ngày 8 — ai giữ file nào, để không ghi đè nhau?

---

## 7. Chạy thử nhanh

- **Test tự động** (cần Docker): `cd java-core && mvn -B test` → **106/106 xanh**.
- **Chạy thật cả chuỗi** (widget → java-core → ai-service → `ai-classify`): làm theo **mục 6** của
  `docs/GIAI-THICH-UC009-UC010-WEB-WIDGET.docx` — dùng **Postgres tạm cổng 5434**, đừng dùng CSDL chung.
