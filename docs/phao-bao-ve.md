# Phao bảo vệ đồ án — Nền tảng Chatbot AI CRM

> Tài liệu ôn cho buổi báo cáo/bảo vệ. Nguyên tắc: **nói thật**. Chỗ nào là rule/chưa làm thì
> nói thẳng theo triết lý Rule→ML→LLM — trung thực là điểm cộng, bị bắt nói vống mới mất điểm.
> (Cập nhật 09/12/2026.)

---

## 0. Một câu mô tả dự án
Nền tảng chatbot AI cắm vào CRM: doanh nghiệp nhúng widget lên web, khách nhắn tin → **AI tự trả
lời có trích dẫn** từ kho tri thức của chính họ (RAG), **từ chối** khi không đủ căn cứ, **chuyển
giao nhân viên** khi cần; kèm CRM đầy đủ (khách hàng, hội thoại, lead/deal/phễu, hạn mức, thanh
toán, kiểm toán). Điểm cốt lõi: **CRM thường + lớp AI thông minh**, không phải chatbot trả lời suông.

## 1. Kiến trúc 1 hình
```
Khách → Widget → Gateway(8080) → java-core (Track A: CRM) ──REST/Kafka──> ai-service (Track B: AI)
                                      │                                        │
                                 Postgres (RLS)                          inference/ (ONNX CPU)
                                 Kafka, Redis, S3                         + Gemini API (LLM)
```
- **Track A (java-core, Java):** sở hữu dữ liệu nghiệp vụ CRM.
- **Track B (ai-service, Python):** điều phối chat, RAG, phân loại ý định. **Không ghi bảng CRM**
  (chỉ đọc REST / phát sự kiện Kafka — ADR-0002).
- Hai làn nối nhau **chỉ qua hợp đồng** (REST nội bộ + 9 topic Kafka), không đụng DB của nhau.

## 2. Triết lý Rule → ML → LLM (ràng buộc chi phí/độ trễ)
```
Rule  (regex, chuẩn hoá)      ~0 ms,   0đ   — làm trước
ML    (router ONNX, scorer)   ~60 ms,  0đ   — khi rule không đủ
LLM   (Gemini sinh câu)       ~2500 ms, $$  — chỉ khi cần
```
**KPI: ≥55% lượt KHÔNG gọi LLM.** Đây là lý lẽ trung tâm của đồ án — mọi thứ "giản dị hơn" đều
giải thích được bằng câu này.

---

## 3. BẢN ĐỒ THẬT / RULE / CHƯA LÀM  ⭐ (học thuộc phần này)

### ✅ THẬT (nói thoải mái) — demo chạy `AI_MODE=remote`, `LLM_MODE=remote`
| Thành phần | Khoe được gì |
|---|---|
| Nhúng BGE-M3 (ONNX INT8, ai-embed) | cosine "niềng răng"~"chỉnh nha" = 0,68 → semantic thật |
| **Router phân loại ý định** | **ONNX INT8 train trên Kaggle** — đây là **ML thật** của đồ án |
| Rerank | ai-rerank, bật khi câu mơ hồ |
| RAG truy hồi lai (hybrid: vector + từ khoá, RRF) | recall@5 = **0,87** trên golden set 84 cặp |
| LLM sinh câu trả lời | Gemini 3.5 flash-lite thật |
| Cách ly tenant | mọi truy vấn vector lọc `tenant_id` trong SQL → rò rỉ giữa tenant = 0 |
| CRM, realtime, thanh toán VietQR, hạn mức, kiểm toán | chạy thật, kiểm đầu-cuối |

### ⚠️ RULE — KHÔNG phải ML đã train (nói khéo)
- **Chấm điểm lead (UC030):** là **bộ quy tắc trọng số**, KHÔNG có model ONNX/XGBoost đã train.
  Công thức: `30 + 35×(có ý định mua) + 15×(hỏi giá) + 10×(≥5 lượt) − 20×(than phiền)`, kẹp 0–100.
  - **Nói đúng:** *"Chấm điểm lead phiên bản này dùng bộ quy tắc trọng số minh bạch trên 8 đặc trưng
    hành vi. Em đã chuẩn hoá hợp đồng 8 đặc trưng + giao diện ONNX, nên thay bằng XGBoost sau mà
    không đổi code gọi — đúng Rule→ML→LLM, bắt đầu từ tầng rẻ nhất."*
  - **ĐỪNG nói:** "lead scoring là mô hình ML/XGBoost đã huấn luyện" (sẽ bị hỏi train set/accuracy).

### ⬜ CHƯA LÀM / HOÃN (nói thẳng, không phải lỗi)
- Semantic cache: bỏ ở Ngày 16 (`cached` luôn false).
- Công cụ MCP (UC021/024/028): hoãn "mở rộng sau đồ án" — nhưng nhánh ý định "gọi công cụ" **vẫn
  trong taxonomy 7 nhánh**, chỉ định tuyến sang chuyển giao.
- p95 dưới tải, eval cuối: **chưa đo** (load test hoãn). Image chưa giảm < 400MB.

---

## 4. Câu hỏi hay gặp + trả lời mẫu

**Q: CRM là gì, AI nằm ở đâu?**
A: CRM là phần quản lý khách hàng & bán hàng (Track A). AI (Track B) là lớp trên: tự trả lời khách,
tạo/chấm điểm lead, chuyển giao nhân viên.

**Q: Lead và Deal khác nhau?**
A: Lead = người mới tỏ ý quan tâm (chưa chắc mua). Deal = một vụ mua cụ thể đang theo đuổi (đã rõ
mua gì, bao nhiêu). Lead đủ tốt → chuyển thành Deal, kéo qua phễu tới khi chốt.

**Q: Phễu bán hàng?**
A: Deal đi qua các chặng (Mới→Tư vấn→Báo giá→Đàm phán→Chốt), mỗi chặng có xác suất thắng. Vào
nhiều ra ít nên gọi là phễu; nhìn phễu biết dự kiến doanh thu.

**Q: Mô hình ML nào là thật, train bằng gì?**
A: Mô hình ML thật là **router phân loại ý định** — ONNX INT8, train trên GPU Kaggle, chạy CPU ở
`inference/`. (Chấm điểm lead hiện là rule — xem mục 3.)

**Q: Làm sao chatbot không trả lời bừa (bịa)?**
A: Ba lớp: (1) không đoạn nào đủ gần → từ chối NOT_COVERED, **không gọi LLM**; (2) che PII trước
khi gửi LLM; (3) hậu kiểm câu trả lời — bỏ trích dẫn không bám nguồn, không câu nào bám nguồn thì
từ chối. Độ phủ trích dẫn ≥ 0,80.

**Q: Dữ liệu khách của doanh nghiệp A có lộ sang B không?**
A: Không. Mỗi truy vấn (kể cả vector) lọc `tenant_id = ai.current_tenant()` ngay trong câu SQL,
cộng RLS ở Postgres (role runtime không phải chủ bảng). Chỉ số nghiệm thu: rò rỉ giữa tenant = 0.

**Q: Khi nào chuyển cho nhân viên?**
A: Khách chủ động xin gặp người (HANDOFF), thao tác cần người (TOOL_CALL), hết hạn mức, hoặc AI lỗi.
Độ tin cậy thấp thì AI **hỏi lại**, không chuyển giao.

**Q: Tiết kiệm chi phí thế nào? / Có phải lúc nào cũng gọi GPT không?**
A: Không. Rule→ML→LLM: ≥55% lượt không gọi LLM (câu chào, hỏi lại, từ chối, mẫu câu đều 0 LLM;
chỉ nhánh cần sinh câu mới gọi Gemini).

**Q: Chịu được bao nhiêu người cùng lúc? p95 bao nhiêu?**
A: **Chưa đo tải** — phần load test đã hoãn sang giai đoạn triển khai. (Nói thẳng.)

**Q: Tốn bao nhiêu tiền API?**
A: Hiện 0đ — dùng bậc miễn phí Gemini; cột chi phí trong hệ thống = 0 vì chưa bật thanh toán.
Công thức tính tiền đã có sẵn (token_vào×giá_vào + token_ra×giá_ra)/1 triệu, chỉ cần điền giá.

**Q: Vì sao RAG đôi khi từ chối câu có vẻ liên quan?**
A: Kho tri thức của tenant đó nhỏ, hoặc câu **không dấu + đồng nghĩa khác chữ** cùng lúc (BGE-M3
nhạy dấu tiếng Việt). Từ chối khi không đủ căn cứ là **hành vi đúng** (thà từ chối còn hơn bịa).

---

## 5. Bẫy cần tránh khi demo
1. **Phải bật `.env`** (AI_MODE/LLM_MODE=remote). Thiếu `.env` → vector giả `mock-hash` → chatbot
   từ chối hết. Kiểm nhanh: hỏi "niềng răng/chỉnh nha" mà trả lời được là đang chạy thật.
2. Demo chạy qua **tunnel về laptop** (`crmai.id.vn`) — laptop phải bật, `cloudflared` + server 8090
   + docker phải chạy (xem `scripts/demo/CHAY-TAY-DEMO.md`). Rớt thì gặp Error 1033.
3. Hỏi theo **tên sản phẩm riêng** dễ bị từ chối; hỏi theo **chính sách/giá/giao hàng** trả lời tốt.
4. Đừng gọi lead scoring là ML. Đừng khẳng định đã đo tải/eval cuối.

## 6. Số liệu khoe được (số THẬT)
- recall@5 = 0,87 (golden 84 cặp; dense-only 0,79). KPI ≥ 0,85 → đạt.
- cosine đồng nghĩa: "niềng răng"~"chỉnh nha" = 0,68; ~"cà phê" = 0,32.
- ≥55% lượt không gọi LLM (KPI đã chốt nhánh ship của router).
- Rò rỉ giữa tenant = 0; image ai-service grep ML runtime = rỗng.
- 17 use case trong phạm vi (đặc tả 20, hoãn 3 UC MCP).
