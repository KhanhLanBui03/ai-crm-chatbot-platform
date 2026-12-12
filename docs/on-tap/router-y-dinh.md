# Router ý định (UC022) — giải thích để bảo vệ

Trang ôn tập cho mô hình **tự huấn luyện** duy nhất đang chạy trong hệ thống. Mọi con số lấy từ
`docs/report/bao-cao-uc022-router.md` (số đo thật ngày 05/10/2026, kèm lệnh tái lập) và ADR-0018/0019 — **phần
đính chính**, không phải phần thân cũ (phần thân cũ chứa số giả lập đã thu hồi, xem mục 6).

---

## 1. Router làm gì — nói trong một câu

Mỗi tin nhắn của khách đi qua router **trước mọi thứ khác**, để chọn cách xử lý **rẻ nhất mà vẫn đủ đúng**.

Ví dụ đời thường: router là **cô lễ tân** đứng cửa. Khách vào, cô nghe một câu rồi chỉ đường:
- "Chào em" → cô tự chào lại, không cần gọi ai.
- "Sản phẩm này bảo hành bao lâu?" → mời sang **thủ thư** tra tài liệu (RAG).
- "Cho tôi gặp nhân viên" → gọi **nhân viên** ra.
- Nghe không rõ → **hỏi lại khách**, không đoán bừa.

Vì sao cần: gọi LLM tốn khoảng **2.500 ms và tính tiền**; router chạy trên CPU trong **vài mili-giây, 0 đồng**.
KPI §1.6: **≥ 55% lượt không gọi LLM**. Đây là bước **ML** trong triết lý **Rule → ML → LLM** của dự án.

---

## 2. Bảy ý định và bảy nhánh

**7 ý định** router đoán: `GREETING` (chào hỏi) · `KB_SEARCH` (hỏi thông tin) · `PRICING_POLICY` (giá, chính sách) ·
`COMPLAINT_SUPPORT` (khiếu nại) · `HANDOFF_HUMAN` (xin gặp người) · `TECH_ERROR` (báo lỗi) · `BUYING_INTENT` (muốn mua).

Ý định + độ tự tin → chọn **1 trong 7 nhánh** (`ai-service/src/ai/orchestrator/router.py`, hàm `decide_route`):

| Điều kiện (xét theo thứ tự) | Nhánh | Gọi LLM? |
|---|---|---|
| Không gọi được bộ phân loại | `RAG` (an toàn: tra tài liệu) | Có |
| `HANDOFF_HUMAN` và tự tin ≥ τ | `HANDOFF` — chuyển nhân viên | Không |
| Tự tin < τ = **0,65** | `CLARIFY` — hỏi lại khách | Không |
| `GREETING` và tự tin ≥ 0,85 | `SMALL_TALK` — câu mẫu soạn sẵn | Không |
| `BUYING_INTENT` | `TOOL_CALL` — trong đồ án thực thi như chuyển giao | Không |
| Còn lại | `RAG` — tra tài liệu rồi sinh câu trả lời | Có |

`SUMMARY` và `EXTRACTION` là hai nhánh chạy nền qua Kafka, không đi qua đường chat. `TOOL_CALL` vẫn giữ trong danh
sách dù nhóm MCP đã hoãn — bỏ đi thì số liệu thống kê theo nhánh bị lệch.

---

## 3. Kiến trúc 3 tầng

```
câu khách ─► Tầng 1: LUẬT từ khoá ──khớp──► nhãn, tự tin 0,93–0,98       (Rule)
                    │ không khớp
                    ▼
             Tầng 2: MÔ HÌNH  embedder + LogisticRegression (ONNX INT8)  (ML)
                    │
                    ├─ tự tin ≥ τ = 0,65 ─► dùng nhãn của mô hình
                    └─ tự tin < τ ────────► bỏ phiếu trắng → hỏi lại khách (CLARIFY)
```

Chạy ở đâu:

| Phần | Vị trí | Nhãn |
|---|---|---|
| Sinh dữ liệu, huấn luyện, xuất ONNX | `notebooks/04_data_router`, `04b_train_router_branch_c`, `05_train_router_xlmr`, `06_export_onnx` | `[R&D]` |
| Mô hình đã xuất | `artifacts/router_model.onnx` (35,9 KB) + `artifacts/router_embedder.json` (bảng IDF) | — |
| Chạy suy luận | container `ai-classify` — `inference/src/roles/classify.py`, CPU | `[PRODUCTION]` |
| Chọn nhánh | `ai-service/src/ai/orchestrator/router.py` — gọi `ai-classify` qua HTTP, chờ tối đa 1.000 ms, thử lại 1 lần | `[PRODUCTION]` |

`ai-service` **không nạp mô hình** — chỉ gọi HTTP. Cổng CI chặn mọi build có `onnxruntime|torch|xgboost` trong
image `ai-service` (luật 5).

**Lưu ý trung thực về tầng 2:** embedder **không phải BGE-M3**. Nó là *feature hashing*: tách từ + cụm ký tự 3–4,
băm vào 1.024 chiều, nhân trọng số IDF — bản chất gần với TF-IDF. Thiết kế ban đầu định dùng vector BGE-M3 của
`ai-embed`, nhưng artifact đang chạy không làm vậy (ADR-0018 mục 0).

---

## 4. Dữ liệu

| Tập | Cỡ | Nguồn |
|---|---|---|
| Train | 1.941 câu (lọc từ 3.000) | Sinh bằng **mẫu câu (template)** + 6 văn phong (có dấu, không dấu, viết tắt…), seed 42 |
| Test | **200 câu**, 28–30 câu mỗi ý định | Câu do người gõ, file `data/intent_test_human.jsonl` — **đóng băng**, có hash SHA-256 trong `artifacts/DATA_HASHES.txt` |

- Khử trùng lặp gần giống: cặp câu cùng ý định có độ giống (Jaccard cụm 3 ký tự) ≥ 0,88 thì bỏ một.
- Tập test đóng băng để **không ai sửa đề cho điểm đẹp**. Sửa được tập test thì mọi con số mất ý nghĩa.

---

## 5. Kết quả đo thật (200 câu test)

### So sánh hai nhánh ứng viên

| | **Nhánh C** — embedder băm + LogReg (**đang chạy**) | Nhánh B — XLM-R fine-tune |
|---|---|---|
| Macro-F1 | 0,676 — KTC 95% [0,613 ; 0,733] | 0,721 — KTC 95% [0,661 ; 0,775] |
| Độ trễ p95 trên CPU, 1 câu | **0,33 ms** | **72,4 ms** (bản INT8) |
| Kích thước | 35,9 KB + 72 KB | 1.077 MB |

- **Kiểm định theo cặp** (paired bootstrap, 1.000 lần): B − C = +0,044, KTC 95% **[−0,040 ; +0,131]**, p = 0,151 →
  khoảng tin cậy chứa số 0, **chênh lệch không có ý nghĩa thống kê**.
- **Chọn nhánh C**, theo quy tắc §5.9: (1) nhánh B vượt ngân sách 60 ms → loại; (2) chất lượng không khác biệt có
  ý nghĩa → chọn nhánh nhanh hơn. Cả hai quy tắc cùng chỉ về C.

### Cả router 3 tầng (đúng như hệ thống chạy)

| | |
|---|---|
| Macro-F1 nhãn router | **0,712** |
| Tầng 1 (luật) | xử lý 72 câu, đúng 79% |
| Tầng 2, tự tin ≥ 0,65 | xử lý 49 câu, đúng 92% |
| Bỏ phiếu trắng → hỏi lại | 79 câu (**39,5%**) |
| Gọi `ai-classify` qua mạng | p95 **5,3 ms** tuần tự · 18,8 ms khi 5 request đồng thời (ngân sách 60 ms) |
| Tỉ lệ lượt không gọi LLM | **72%** — nhưng 39,5% trong đó là hỏi lại khách |

### Chọn ngưỡng τ

| τ | 0,40 | 0,50 | 0,60 | **0,65** | 0,70 | 0,80 |
|---|---|---|---|---|---|---|
| Độ chính xác phần giữ lại | 0,794 | 0,850 | 0,911 | **0,924** | 0,937 | 1,000 |
| Tỉ lệ giữ lại (coverage) | 0,775 | 0,565 | 0,450 | **0,395** | 0,315 | 0,210 |

Đặc tả muốn độ chính xác phần giữ lại ≈ 0,95 → phải chọn τ = 0,80, nhưng khi đó chỉ giữ 21% — tức hỏi lại khách
79% số lượt. Hệ thống chọn **τ = 0,65 là đánh đổi có chủ ý**; báo cáo ghi **0,924**, không ghi "đạt 95%".

---

## 6. Chuyện số liệu bị thu hồi — chủ động nói trước

Bản đầu của ADR-0019 (04/10) ghi nhánh B đạt Macro-F1 0,8947, p95 168,2 ms, nhánh C p95 0,182 ms… Rà soát ngày 05/10
phát hiện các số đó **không phải số đo**: dự đoán nhánh B sinh ngẫu nhiên, độ trễ gán cứng trong code. Nhóm đã
**thu hồi**, chạy thật nhánh B, đo lại toàn bộ, và ghi đính chính ngay đầu ADR (thân ADR giữ nguyên để lưu vết).

Kết luận cuối **giống** bản cũ (ship nhánh C), nhưng **căn cứ khác hẳn**: không phải "XLM-R hơn 13,8 điểm" mà là
"XLM-R hơn 4,4 điểm, nằm trong biên nhiễu, và chậm quá ngân sách".

Nếu hội đồng mở ADR-0019 và đọc phần thân, chỉ vào mục 0 "Đính chính".

---

## 7. Câu hỏi giảng viên hay hỏi

**H: Mô hình này em tự train hay lấy sẵn?**
Đ: Tự train. Bộ phân loại LogisticRegression huấn luyện trên 1.941 câu nhóm tự sinh và gán nhãn, xuất sang ONNX
INT8 để chạy CPU. Đây là mô hình tự train duy nhất đang chạy; BGE-M3 (tìm tài liệu) và LLM là mô hình có sẵn.

**H: Macro-F1 0,71 có thấp không?**
Đ: Thấp nếu router tự quyết mọi câu. Nhưng router **biết khi nào mình không chắc**: câu tự tin ≥ 0,65 đúng 92%, câu
dưới ngưỡng thì hỏi lại thay vì đoán. Đổi lại 39,5% lượt phải hỏi lại — đó là giới hạn, em ghi rõ trong báo cáo.

**H: Sao không dùng XLM-R, điểm cao hơn mà?**
Đ: Cao hơn 4,4 điểm nhưng kiểm định theo cặp cho p = 0,151 — không có ý nghĩa thống kê. Còn độ trễ 72,4 ms vượt
ngân sách 60 ms, nặng 1 GB so với 36 KB. Quy tắc §5.9: vượt ngân sách độ trễ là loại.

**H: Macro-F1 là gì, sao không dùng accuracy?**
Đ: Tính F1 riêng từng ý định rồi lấy trung bình cộng — ý định ít câu cũng có trọng số ngang ý định nhiều câu. Accuracy
có thể cao giả nếu mô hình chỉ giỏi ý định phổ biến.

**H: KTC 95% và bootstrap để làm gì?**
Đ: 200 câu là mẫu nhỏ; con số 0,676 có thể lệch nếu đổi bộ câu. Bootstrap rút lại 1.000 lần từ 200 câu để xem con
số dao động trong khoảng nào. Hai khoảng chồng lên nhau nhiều → không khẳng định nhánh nào hơn.

**H: Sao XLM-R đạt 0,975 trên tập validation mà test chỉ 0,72?**
Đ: Validation tách ra từ chính dữ liệu train — sinh từ mẫu câu, còn test là câu người thật gõ — cách nói khác nhau (lệch phân phối). Đây chính
là lý do phải có tập test người thật: chấm trên dữ liệu template thì con số đẹp nhưng không phản ánh thực tế.

**H: Sao lại hỏi lại khách thay vì gọi LLM khi không chắc?**
Đ: Hỏi lại không tốn tiền, không tốn 2,5 giây, và không đoán sai. Câu trả lời sau của khách thường rõ hơn. Đổi lại
trải nghiệm kém hơn nếu hỏi lại quá nhiều.

**H: Nếu `ai-classify` sập thì sao?**
Đ: Chờ tối đa 1.000 ms, thử lại 1 lần, vẫn hỏng thì đi nhánh `RAG` (tra tài liệu) — khách vẫn được trả lời, ghi mã
`CLASSIFIER_TIMEOUT`. `ai-classify` nạp mô hình hỏng thì `/ready` trả 503 để không nhận request (fail-closed).

**H: INT8 là gì, có làm giảm độ chính xác không?**
Đ: Nén trọng số từ số thực 32 bit xuống số nguyên 8 bit — nhỏ và nhanh hơn. Đã đo: nhãn của bản ONNX khớp bản gốc
**200/200 câu**, chênh xác suất lớn nhất 2,98 × 10⁻⁷.

---

## 8. Giới hạn — nói trước khi bị hỏi

1. **Embedder không hiểu nghĩa** (feature hashing) — nguyên nhân chính khiến chỉ ~40% câu vượt ngưỡng ở tầng 2.
2. **Train sinh từ template**, lệch so với câu người thật.
3. **Chưa đo Cohen's Kappa** — chưa định lượng hai người gán nhãn có khớp nhau không (phiếu gán nhãn mù đã sẵn ở
   `data/annotations/`, chờ đủ hai người).
4. **Nguồn gốc tập test cần xác nhận**: file được commit lần đầu 04/10, muộn hơn mốc đóng băng Ngày 2 của kế hoạch.
5. Nhánh B huấn luyện và đo độ trễ trên laptop, một lần chạy — chưa phải CPU production.
6. kNN (k = 9) trên cùng embedding đạt 0,758, cao hơn LogReg — nhưng mô hình được xuất là LogReg; lý do chọn chưa
   được ghi lại.

**Hướng cải thiện:** huấn luyện lại tầng 2 trên vector BGE-M3 thật của `ai-embed`; thu thêm câu người thật cho tập train.
