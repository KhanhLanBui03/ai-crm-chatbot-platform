# Bàn giao ngữ cảnh dự án — Nền tảng Chatbot AI CRM

> **File này viết cho một AI (hoặc kỹ sư) tiếp nhận dự án từ đầu.** Đọc hết file này là đủ
> hiểu bối cảnh để bắt tay làm. Nguồn luật chi tiết và có thẩm quyền vẫn là `CLAUDE.md` ở gốc
> repo và `ai-service/CLAUDE.md`, `web-dashboard/CLAUDE.md`; file này tóm lược + bổ sung **trạng
> thái hiện tại** (cập nhật 09/12/2026).

---

## 1. Dự án là gì

Nền tảng **Chatbot AI cho CRM**: doanh nghiệp nhúng một widget chat lên website của họ; khách
nhắn tin, **trợ lý AI tự trả lời có trích dẫn** từ kho tri thức của chính doanh nghiệp đó (RAG),
**từ chối** khi không đủ căn cứ, và **chuyển giao cho nhân viên** khi cần. Kèm CRM đầy đủ: quản
lý khách hàng, hội thoại/hộp thư, lead/deal/phễu bán hàng, hạn mức gói dịch vụ, thanh toán, kiểm
toán & tuân thủ dữ liệu cá nhân (Nghị định 13).

- **Bối cảnh:** đồ án tốt nghiệp (KLTN), **2 người** (Dev A, Dev B). Hạn thật **31/12/2026**.
- **Phạm vi khoá: 17 use case** (đặc tả có 20 UC AI; ba UC nhóm MCP — **UC021, UC024, UC028** —
  đã hoãn *Mở rộng sau đồ án*). Không bao giờ bỏ nguyên một UC; giảm độ sâu thì được.
- Lịch nội bộ "21 ngày" đã kết thúc sớm ở **Ngày 17**; các Ngày 16/18/19/20 (đọc số liệu, triển
  khai cloud, load test, eval cuối) **đã hoãn** — làm nốt khi lên production.

## 2. Kiến trúc hai tầng (Track A / Track B)

Hai làn, nối nhau **chỉ qua REST nội bộ + sự kiện Kafka** (ADR-0002) — không làn nào ghi thẳng
bảng của làn kia.

- **Track A — nghiệp vụ CRM** (`java-core`, Spring Boot/Java 23): tenant, user, RBAC, khách hàng,
  kênh, hội thoại, tin nhắn, lead, deal, hoạt động, hạn mức, thanh toán, kiểm toán, realtime
  WebSocket. Là nơi **sở hữu dữ liệu nghiệp vụ**.
- **Track B — AI** (`ai-service` + `inference`, Python/FastAPI): điều phối lượt chat, RAG, phân
  loại ý định, trích xuất, guardrails. **Không ghi bảng CRM**; chỉ đọc qua REST hoặc phát sự kiện.

### Các service (xem `docker-compose.yml`)
| Service | Vai | Cổng |
|---|---|---|
| `gateway` | Spring Cloud Gateway — cổng vào DUY NHẤT, gắn `X-Tenant-Id` sau xác thực | 8080 |
| `eureka-server` | service discovery | 8761 |
| `java-core` | Track A (CRM) | (sau gateway) |
| `ai-service` | Track B — API chat/RAG đồng bộ | 8000 |
| `ai-worker` | Track B — tiêu thụ Kafka, nạp tài liệu (bất đồng bộ) | — |
| `inference` | model ONNX chạy CPU: `ai-embed` (BGE-M3 int8, 8091), `ai-rerank` (8082), router | — |
| `web-dashboard` | React 19 + Vite — bảng điều khiển nhân viên | 5173 |
| `web-widget` | widget nhúng (nginx) | 5174 |
| `postgres` 1 DB `thesis_crm` · `redis` · `kafka`+`zookeeper` · `rustfs` (S3) · `prometheus`+`grafana` | hạ tầng | — |

Mọi lời gọi của `web-dashboard`/`web-widget` đi qua gateway (`/api` `/ai` `/ws` proxy trong
`vite.config.ts`). **WebSocket realtime** đi same-origin `/ws` → gateway → java-core.

## 3. Triết lý xử lý: Rule → ML → LLM (ràng buộc chi phí/độ trễ)

```
1. Rule   regex, chuẩn hoá, allow-list   — Python thuần, ~0 ms,  0đ
2. ML     router ý định, lead scorer     — ONNX CPU,   ~60 ms,  0đ
3. LLM    sinh câu trả lời, trích xuất   — Gemini API, ~2.500 ms, tính tiền
```
**KPI: ≥55% lượt KHÔNG gọi LLM.** Đường nhanh bật khi `confidence >= 0,85` và intent thuộc danh
sách đi nhanh. Trước khi thêm một lời gọi LLM, hỏi: bước này có làm được bằng rule/ML không?

## 4. Sáu luật KHÔNG BAO GIỜ vi phạm

1. **`tenant_id` LUÔN từ ngữ cảnh đã xác thực** — header `X-Tenant-Id` do gateway gắn
   (`ai-service/src/api/deps.py`). Không bao giờ từ body/query/path. Thiếu thì ném lỗi ngay.
2. **AI không ghi bảng nghiệp vụ CRM.** Chỉ đọc qua REST hoặc phát sự kiện Kafka.
3. **`SET LOCAL app.tenant_id` (ai-service: `set_config('app.tenant_id', …, true)`) trong CÙNG
   transaction** với truy vấn. Runtime dùng role **`ai_app`** (không phải chủ bảng — chủ bảng bypass RLS).
4. **Mọi truy vấn vector lọc `tenant_id` ngay trong truy vấn** (ADR-0007) — xem
   `ai-service/src/ai/rag/retrieve/hybrid.py` (hằng `_DIEU_KIEN`, cả hai làn vector + từ khoá).
5. **`ai-service` không nạp model.** Train trên GPU Kaggle, chạy CPU ở `inference/`. Cổng chặn CI:
   `pip list | grep -E "onnxruntime|torch|xgboost"` trong image `ai-service` phải **RỖNG**.
6. **Contract-first.** Sửa `docs/openapi/` hay `docs/events/` là đổi hợp đồng liên làn — báo Track
   A trước. Nháp để ở `docs/contracts/`.

## 5. Mô hình dữ liệu

Một PostgreSQL DB `thesis_crm`, **7 schema**, ~32 bảng (ERD đầy đủ: `docs/erd-mermaid.md`;
bản vẽ draw.io: `docs/erd-crm.drawio` chi tiết, `docs/erd-crm-tongquan.drawio` tổng quan).

- **Track A:** `platform` (tenant, user, role, subscription, usage, audit, payment, outbox) ·
  `engagement` (contact, channel, conversation, message) · `sales` (pipeline, lead, deal,
  activity, lead_scores) · `analytics` (metrics_daily, processed_events).
- **Track B:** `knowledge` (knowledge_documents, knowledge_chunks — **vector 1024 chiều**) ·
  `ai` (ai_interactions, ai_feedback, ai_tool_calls) · `integration` (mcp_servers).
- **RLS bật trên mọi bảng tenant.** Policy chuẩn: `tenant_id = platform.current_tenant()`;
  PLATFORM_ADMIN có nhánh `is_platform_admin = 'true' OR …` (V123) để đọc/ghi xuyên tenant.

### Migration — Flyway (KHÔNG phải Alembic)
- java-core: `java-core/src/main/resources/db/migration/V*.sql` — **mới nhất V147, kế tiếp V148**.
- ai-service: migration riêng — **mới nhất V216, kế tiếp V217** (chạy qua script `migrate-ai`).
- ⚠️ Bẫy: `scripts/migrate-ai.sh` trên Git Bash hay lỗi đường dẫn — xem memory/notes.

## 6. Quy ước code

- **Tài liệu, comment, commit message viết tiếng Việt.** Tên file và định danh trong code **không
  dấu**. Biến/prop nghiệp vụ: tiếng Việt không dấu, camelCase (vd `datMoTao`, `onDoiTrang`).
- **java-core dùng JPA/Entity**; native SQL chỉ khi JPA không làm được và phải ghi lý do.
- **web-dashboard:** React 19 + Vite (SPA, không Next.js). RTK Query là cơ chế DUY NHẤT cho state
  máy chủ. Kiểu API sinh từ OpenAPI (`npm run gen:api`) — KHÔNG sửa tay `src/types/api-schema.d.ts`.
  Màu trạng thái dùng token `success/warning/info/destructive` (KHÔNG dùng `chart-*` cho trạng thái).
  6 mẫu màn M1–M6 (ListPage, DetailPage, FormDialog, SettingsPage, KpiDashboard, StatusPage).
- **Nhãn `[R&D]` vs `[PRODUCTION]`:** code vào image production phải không chứa torch/onnxruntime.
- **Commit:** `chore/ feat/ fix/ docs/ data/` + mô tả tiếng Việt không dấu, nói *vì sao*. **KHÔNG**
  ghi `Co-Authored-By: Claude` hay `Generated with Claude`.
- **Mỗi UC một nhánh:** tách từ `origin/develop`, `push -u origin <nhánh>`, PR vào `develop`.
  **Người dùng tự tạo PR** — agent không commit/push trừ khi được yêu cầu.

## 7. Bảy chỉ số nghiệm thu (§1.6)

| Chỉ số | Ngưỡng | Trạng thái hiện tại |
|---|---|---|
| p95 `/v1/ai/chat` | < 4.000 ms, không tăng dần | dưới tải: **chưa đo** (load test hoãn) |
| Tổng p95 suy luận CPU | < 480 ms | rerank bật làm lượt chậm (~20s máy demo RAM thấp) |
| Tỉ lệ lượt không gọi LLM | ≥ 55% | router đã chốt nhánh ship |
| recall@5 golden set | ≥ 0,85 | 0,87 (84 cặp, hybrid) |
| Độ phủ trích dẫn | ≥ 0,80 | hậu kiểm đang chạy |
| Rò rỉ dữ liệu giữa tenant | 0 | ✅ lọc tenant trong mọi truy vấn vector |
| Image `ai-service` sạch ML runtime | grep RỖNG | ✅ (nhưng image 776MB → cổng dung lượng đỏ) |

Golden set đóng băng ở `ai-service/tests/eval/golden_set.jsonl` (ADR-0017) — **cấm sửa** (cùng
`data/intent_test_human.jsonl` 200 câu người thật và `artifacts/DATA_HASHES.txt`).

## 8. Trạng thái hiện tại (09/12/2026)

**Đã chạy thật:**
- Luồng chat AI end-to-end: RAG với embedding **BGE-M3 thật** (đồng nghĩa khác chữ trúng, rerank
  bật), từ chối khi thiếu căn cứ, chuyển giao người, che PII trước khi gửi Gemini.
- Hộp thư realtime WebSocket (tin nhắn + CONVERSATION_UPDATED + HANDOFF_REQUESTED + WORK_ASSIGNED).
- CRM: lead/deal/phễu, hoạt động, hạn mức gói (UC006), thanh toán VietQR/SePay (kiểm đầu-cuối 06/12),
  kiểm toán & xoá dữ liệu cá nhân (UC041), OTP/đặt lại mật khẩu.
- Cổng quản trị nền tảng (super admin): thống kê, quản lý tenant/gói/giao dịch.
- **Demo công khai HTTPS** qua Cloudflare named tunnel `crmai.id.vn` → laptop: 4 doanh nghiệp demo
  (Ngân Hà, An Tâm, Trí Việt, Gió Biển) nhúng widget thật, chat có trích dẫn. Mật khẩu chung
  `Admin@123456`. Dùng **bậc miễn phí Gemini** (nên `cost_vnd = 0`).

**Còn nợ / chưa làm:**
- Triển khai cloud chính thức, dữ liệu thật quy mô, thanh toán Gemini: **hoãn** (N18–N20).
- Load test / p95 dưới tải: **chưa đo**. Eval cuối: chưa (số mới nhất của N13/N15).
- Giảm image < 400MB: chưa → cổng CI dung lượng đỏ. CI `develop` đỏ kéo dài từ 08/11.
- Khoảng trống RAG duy nhất: câu **không dấu + đồng nghĩa khác chữ** cùng lúc (BGE-M3 nhạy dấu).

**Nợ kỹ thuật đã biết (review 08/12 cổng quản trị gói/giao dịch — 7 sạn):**
- ✅ Đã sửa: #1,#2 đồng bộ hạn mức khi admin xác nhận giao dịch/đổi gói (thiếu bước
  `syncUsageRecordQuotas`); #3 thêm phân trang bảng giao dịch; #5 mutation admin chuyển sang dạng
  `query:` để toast hiện câu lỗi thật của server.
- ⏳ Còn: #4 `AdminTransactionService.danhSach` nạp toàn bộ tx+tenant vào bộ nhớ & KPI tổng bỏ qua
  bộ lọc (thẻ số lệch bảng); #6 `vite.config.ts` đọc `VITE_ALLOWED_HOSTS` từ `process.env` (Vite
  không nạp .env lúc load config); #7 chu kỳ gói tính `30 ngày × số tháng` thay vì tháng dương lịch.

> Các thay đổi review này hiện **chưa commit** (working tree). Phần lõi AI đã review: **sạch**.

## 9. Môi trường & cách chạy

- **OS máy dev:** Windows 11, shell PowerShell 7 + Git Bash. Maven ở `%MAVEN_HOME%` (không có
  `mvn`/`mvnw` trên PATH); JDK 23. RAM hạn chế — chạy container cẩn thận.
- **Dựng cả cụm:** `docker compose up -d`. **Chạy FE dev:** `cd web-dashboard && npm run dev` (:5173)
  — nhớ `cp .env.example .env` lần đầu (thiếu `.env` → lỗi 500 câm ở màn đăng nhập).
- **psql:** `docker exec crm-postgres psql -U crm_owner -d thesis_crm` (role `crm_owner` bypass RLS
  để tra cứu; runtime app dùng `crm_app`/`ai_app`). KHÔNG dùng user `postgres`.
- **Bật lại demo sau reboot:** chạy `cloudflared tunnel run crmai` + server định tuyến tenant
  `scripts/demo/tenant_server.py` (:8090) + `docker compose up`. (Script `bat-demo.sh` cũ còn dùng
  quick tunnel — lỗi thời, đừng chạy.)

## 10. Đọc thêm (đừng đoán — tra đúng nguồn)

| Cần biết | Đọc |
|---|---|
| Luật chung cho mọi agent | `CLAUDE.md` (gốc) · `ai-service/CLAUDE.md` · `web-dashboard/CLAUDE.md` |
| Vì sao chọn như vậy | `docs/adr/` — 24 ADR (0001–0024), kế tiếp 0025 |
| Cây thư mục, đặt file mới ở đâu | `ai-service/README.md` · `web-dashboard` CLAUDE.md §2 |
| Đặc tả 20 UC AI | `docs/Dac-ta-UseCase-Module-AI.docx` |
| Kiến trúc, ngân sách độ trễ | `docs/MASTER_PLAN_AI_CRM_v8.md.docx` §3.2, §5.3 |
| Hợp đồng liên làn | `docs/openapi/` · `docs/events/` (nháp `docs/contracts/`) |
| Bảo mật, dữ liệu cá nhân | `docs/threat-model.md` — T1–T8 |
| Cột/kiểu/khoá bảng + ERD | `docs/erd-mermaid.md` · `docs/erd-crm*.drawio` |
| Kế hoạch & ngưỡng từng ngày | `docs/Ke-hoach-21-ngay-Module-AI-CRM.xlsx` |

## 11. Điểm đã CHỐT (đừng mở lại — ADR)

- Vector **1024 chiều** (không phải 768) · schema **`knowledge.knowledge_*`** (không phải `ai.chunks`).
- Migration **Flyway V2xx** · role runtime **`ai_app`** · endpoint **`/v1/ai/**`**.
- **9 topic Kafka** (8 Master Plan + `crm.deal.closed`) · nhãn lead ở **`sales.lead_scores`**.
- recall@5 lấy ngưỡng **0,85** (sửa rule cho khớp nếu gặp 0,80).
- Nhóm MCP (UC021/024/028) hoãn, **nhưng nhánh ý định "gọi công cụ" (TOOL_CALL) vẫn giữ trong
  taxonomy 7 nhánh UC022**, chỉ định tuyến sang chuyển giao — đừng bỏ khỏi taxonomy.

---
*Hết. Khi có luật không truy được về `docs/`, ghi `[CẦN XÁC NHẬN]` và hỏi người dùng — đừng đoán.*
