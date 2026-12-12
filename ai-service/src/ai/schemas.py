"""DTO vào/ra của ai-service.

MẪU cho tầng schemas. Pydantic model ở đây là GIAO ƯỚC với java-core — mọi thay đổi phải
đồng bộ với docs/openapi/ai-service-to-java-core.yaml (``ChatRequest``, ``ChatResponse``,
``Citation``). Sửa ở đây mà không sửa ở đó là đơn phương đổi hợp đồng liên làn.

Không dùng lại các model này làm entity CSDL. ORM model nằm ở src/ai/db/models/.
"""

import unicodedata
from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

# Bốn giá trị route của hợp đồng. Bảy nhánh nội bộ (ai_interactions.branch, V204) được
# chiếu xuống bốn giá trị này ở orchestrator/router.py — java-core không cần biết bảy nhánh.
ChatRoute = Literal["FAST_PATH", "RAG", "FALLBACK", "HANDOFF"]

# Bốn lý do từ chối — khớp TỪNG CHỮ với CHECK của ai.ai_interactions.refusal_reason (V204).
RefusalReason = Literal["NOT_COVERED", "OUT_OF_SCOPE_DATA", "LOW_CONFIDENCE", "SAFETY_PROBE"]


class Citation(BaseModel):
    """Một căn cứ mà câu trả lời dựa vào. Bắt buộc có để chống bịa đặt (thí nghiệm E6)."""

    chunk_id: UUID
    document_id: UUID
    title: str | None = None
    snippet: str | None = None
    score: float


class HistoryMessage(BaseModel):
    role: Literal["user", "assistant", "system"]
    content: str


class ChatRequest(BaseModel):
    """java-core yêu cầu ai-service trả lời một lượt hội thoại."""

    conversation_id: UUID
    message: str = Field(min_length=1)
    history: list[HistoryMessage] = Field(default_factory=list)
    metadata: dict[str, Any] = Field(default_factory=dict)


class ChatResponse(BaseModel):
    """Kết quả một lượt đi qua router ý định và nhánh xử lý."""

    # Khoá của dòng ai.ai_interactions — java-core gửi lại khi khách/nhân viên đánh giá (UC027).
    # None chỉ khi dựng ChatResponse ngoài run_turn (test).
    interaction_id: UUID | None = None
    answer: str
    citations: list[Citation] = Field(default_factory=list)
    route: ChatRoute
    # Từ chối khi không đủ căn cứ. Đây là hành vi đúng, không phải lỗi (E7).
    refused: bool = False
    # Một trong bốn lý do UC025 khi refused = true, ngược lại None.
    refusal_reason: RefusalReason | None = None
    handoff: bool = False
    groundedness_score: float | None = None
    latency_ms: int
    cost_vnd: float | None = None
    # LLM không phục vụ được (circuit breaker mở, quá hạn) ⇒ câu trả lời trích nguyên văn đoạn
    # liên quan nhất. HTTP vẫn 200 — suy giảm không phải lỗi của người gọi (UC023, Ngày 9).
    degraded: bool = False
    # Thời gian từng chặng (ms): guard, classify, embed, retrieve, rerank, generate, postguard,
    # total. Chặng không chạy thì không có khoá.
    latency_breakdown: dict[str, int] = Field(default_factory=dict)


# ── Kho tri thức — UC018 ─────────────────────────────────────────────────────


class KbDocumentCreate(BaseModel):
    """java-core báo: tệp đã nằm trong kho dùng chung, hãy tạo bản ghi ``PENDING``.

    KHÔNG có trường ``tenant_id``: tenant chỉ đến từ header ``X-Tenant-Id`` (ADR-0001).
    ``extra="forbid"`` biến việc lén gửi ``tenant_id`` trong body thành lỗi 422 ồn ào, thay vì
    bị bỏ qua trong im lặng — bỏ qua thì không ai biết phía gọi đang hiểu sai hợp đồng.

    ``title`` tối đa 255 chứ không phải 300 như đặc tả: khớp ``varchar(255)`` của V202, để
    tiêu đề dài bị 422 ở đây thay vì nổ 500 ở CSDL. Độ lệch ghi ở ADR-0020.
    """

    model_config = ConfigDict(extra="forbid")

    # URI object trong kho S3: s3://{bucket}/{tenant_id}/…/{ten-tep} (ADR-0022).
    # Kiểm thuộc tenant ở rag/ingest/luu_tru.py.
    file_uri: str = Field(min_length=1, max_length=2048)
    # Tên gốc để hiển thị và để biết đuôi tệp người dùng khai — không dùng để đọc tệp.
    file_name: str = Field(min_length=1, max_length=255)
    title: str = Field(min_length=3, max_length=255)
    description: str | None = Field(default=None, max_length=500)
    # Quyết định bộ tách từ ở bước chia đoạn của UC019.
    language: Literal["vi", "en"] = "vi"
    # Người tải lên — java-core biết từ JWT. Chỉ lưu uuid trần, không FK (ADR-0002).
    uploaded_by: UUID | None = None

    @field_validator("file_name", "title", "description", mode="before")
    @classmethod
    def _nfc_roi_strip(cls, v: object) -> object:
        """Chuẩn hoá NFC rồi strip — chạy TRƯỚC khi Pydantic đếm độ dài.

        ``len()`` của Python và ``varchar(n)`` của Postgres đều đếm CODE POINT. Chữ tiếng Việt
        dạng NFD (hay gặp khi dán từ macOS) tách ``ệ`` thành 3 code point, nên một tiêu đề
        nhìn thấy ~150 chữ đã có thể vượt 255. NFC trước thì hai tầng đếm cùng một con số,
        và tiêu đề lưu xuống CSDL cũng ở đúng một dạng — so trùng tiêu đề để tăng ``version``
        mới đúng.
        """
        if isinstance(v, str):
            return unicodedata.normalize("NFC", v).strip()
        return v

    @field_validator("description")
    @classmethod
    def _mo_ta_rong_la_none(cls, v: str | None) -> str | None:
        """Mô tả chỉ toàn khoảng trắng coi như không có — không lưu chuỗi rỗng xuống CSDL."""
        return v or None


class KbDocumentAccepted(BaseModel):
    """Phản hồi 202: tài liệu đã nhận và xếp hàng, CHƯA lập chỉ mục.

    ``job_id`` bằng đúng ``document_id``: cột ``status`` của ``knowledge_documents`` thay cho
    bảng ``ingestion_jobs`` (V202 dòng 4–5) — mỗi tài liệu có đúng một tiến trình nạp.
    """

    document_id: UUID
    job_id: UUID
    title: str
    version: int
    status: Literal["PENDING"] = "PENDING"
    source_type: str
    mime_type: str


# ── Tiến độ nạp — UC019, SCR033 ──────────────────────────────────────────────
# [CẦN XÁC NHẬN] Hợp đồng ai-service → java-core: ``/v1/ingestion-jobs`` của
# ``docs/openapi/ai-service-to-java-core.yaml`` còn TODO. Tên trường ở đây bám ``CongViecNap`` của
# ``dashboard-api.yaml`` (đổi snake_case → camelCase ở java-core) để java-core chỉ phải đổi tên,
# không phải tính lại gì.


class IngestionStep(BaseModel):
    """Một trong sáu bước và trạng thái của nó."""

    step: Literal["QUEUED", "EXTRACTING", "CHUNKING", "EMBEDDING", "INDEXING", "DONE"]
    state: Literal["DONE", "RUNNING", "PENDING", "FAILED", "SKIPPED"]


class IngestionJobProgress(BaseModel):
    """Tiến độ một job nạp — ``job_id`` = ``document_id`` (V202: một tài liệu, một tiến trình nạp).

    ``chunks_created`` đếm THẬT trong ``knowledge_chunks`` lúc đọc; ``chunks_total`` là số đoạn dự
    kiến sau chặng CHUNKING (``null`` trước đó). ``error_code`` tách từ tiền tố của
    ``error_message`` (``"{code}: {câu hiển thị}"``, xem ``document_repository.danh_dau_that_bai``).
    """

    job_id: UUID
    document_id: UUID
    document_title: str
    # REINDEX khi dòng là bản bóng của một lượt nạp lại (``replaces_document_id``, ADR-0031).
    # ``REPLACE`` của hợp đồng chưa có nguồn: tải lại cùng tiêu đề tạo version mới, không thay
    # bản cũ.
    trigger: Literal["UPLOAD", "REINDEX"] = "UPLOAD"
    state: Literal[
        "QUEUED", "EXTRACTING", "CHUNKING", "EMBEDDING", "INDEXING", "DONE", "FAILED"
    ]
    status: str
    attempt: int
    steps: list[IngestionStep]
    chunks_created: int
    chunks_total: int | None
    percent: float = Field(ge=0, le=100)
    error_code: str | None
    error_message: str | None
    duration_ms: int | None
    started_at: datetime | None
    finished_at: datetime | None
    created_at: datetime
    updated_at: datetime


class IngestionJobPage(BaseModel):
    """Hàng đợi nạp của tenant (SCR033) — cùng vỏ ``items/total/page/size`` với ``DocumentPage``."""

    items: list[IngestionJobProgress]
    total: int
    page: int
    size: int


# ── Đánh giá chất lượng — UC027 ──────────────────────────────────────────────
# Bám ``FeedbackRequest`` của docs/openapi/ai-service-to-java-core.yaml (interaction_id, rating
# 1/-1, comment, corrected_answer) — THÊM ba trường V204 bắt buộc mà hợp đồng còn thiếu:
# ``reason_code``, ``rater_type``, ``rater_user_id``.
# Nháp hợp đồng: docs/contracts/uc025-uc027-tu-choi-danh-gia.md.

FeedbackReason = Literal["WRONG_INFO", "IRRELEVANT", "INCOMPLETE", "BAD_TONE"]


class FeedbackRequest(BaseModel):
    """Khách (widget) hoặc nhân viên (hộp thư) đánh giá một lượt trả lời.

    ``extra="forbid"``: lén gửi ``tenant_id`` thành 422 ồn ào (ADR-0001), như ``KbDocumentCreate``.
    Hai ràng buộc chéo trường (chê thì có lý do; nhân viên thì có mã người dùng) KHÔNG kiểm ở đây
    mà ở ``service.record_feedback`` — để trả mã lỗi riêng ``REASON_REQUIRED`` / ``INVALID_RATER``
    như đặc tả UC027, thay vì ``INVALID_REQUEST`` chung của lỗi validate.

    ``AUTO_EVAL`` không nhận từ API: nhãn máy chỉ do bộ chấm tự động trong ai-service ghi.
    """

    model_config = ConfigDict(extra="forbid")

    # Có trong body ở POST /v1/ai/feedback; ở POST /v1/ai-interactions/{id}/feedback thì lấy
    # từ đường dẫn — None ở body là bình thường.
    interaction_id: UUID | None = None
    rating: Literal[1, -1]
    reason_code: FeedbackReason | None = None
    rater_type: Literal["CUSTOMER", "AGENT"] = "CUSTOMER"
    # java-core điền từ JWT của nhân viên. KHÔNG phải tenant — tenant chỉ từ X-Tenant-Id.
    rater_user_id: UUID | None = None
    comment: str | None = Field(default=None, max_length=2000)
    # Câu trả lời đúng do nhân viên sửa — nguồn phát hiện khoảng trống tri thức (V204).
    corrected_answer: str | None = Field(default=None, max_length=4000)

    @field_validator("comment", "corrected_answer", mode="before")
    @classmethod
    def _rong_la_none(cls, v: object) -> object:
        if isinstance(v, str):
            v = unicodedata.normalize("NFC", v).strip()
            return v or None
        return v


class FeedbackRecorded(BaseModel):
    """Bám ``ActionSuccessResponse`` (success, message) — thêm id và cờ tạo mới/cập nhật."""

    success: Literal[True] = True
    message: str
    feedback_id: UUID
    # False = phía này đã đánh giá lượt này trước đó, đã CẬP NHẬT dòng cũ (UC027 luồng phụ 2.1).
    created: bool


# ── Khoảng trống tri thức — UC025 bước 8, SCR034 ─────────────────────────────


class KnowledgeGapItem(BaseModel):
    """Bám ``KnowledgeGapItem`` (query_text, unanswered_count, last_occurred_at) — THÊM các trường
    mà ``KhoangTrongTriThuc`` của dashboard-api.yaml cần, để java-core chỉ đổi tên trường."""

    # uuid5 tất định từ (tenant, lý do, câu đã chuẩn hoá) — ổn định giữa các lần gọi để giao diện
    # làm khoá; KHÔNG phải khoá chính của bảng nào (không có bảng knowledge_gaps).
    id: UUID
    query_text: str
    gap_type: Literal["NOT_COVERED", "OUT_OF_SCOPE_DATA", "LOW_CONFIDENCE"]
    unanswered_count: int
    # Số hội thoại khác nhau — xấp xỉ "số khách khác nhau" (ai_interactions không có contact_id).
    distinct_conversation_count: int
    first_occurred_at: datetime
    last_occurred_at: datetime


class KnowledgeGapPage(BaseModel):
    items: list[KnowledgeGapItem]
    total: int
    page: int
    size: int


# ── Danh sách lượt xử lý — UC023 bước 10 · UC025 bước 4 · UC027 bước 8, SCR036 ─
# Hình dạng của ``LuotXuLyAi`` (dashboard-api.yaml) ở snake_case — java-core chỉ đổi tên trường và
# gộp chặng độ trễ. Đợt GD2, nháp ở docs/contracts/giao-dien-gd.md mục 4.

# Bảy nhánh nội bộ — khớp TỪNG CHỮ với CHECK của ai.ai_interactions.branch (V204).
InteractionBranch = Literal[
    "SMALL_TALK", "RAG", "TOOL_CALL", "CLARIFY", "HANDOFF", "SUMMARY", "EXTRACTION"
]


class InteractionCitation(BaseModel):
    chunk_id: UUID
    document_id: UUID
    document_title: str
    section_path: str | None = None
    snippet: str | None = None


class InteractionFeedback(BaseModel):
    """Một đánh giá của NGƯỜI. ``AUTO_EVAL`` chỉ vào tổng hợp ``/v1/ai/quality``, không có ở đây."""

    id: UUID
    rater_type: Literal["CUSTOMER", "AGENT"]
    # java-core tra tên nhân viên từ đây (platform.users) — ai-service không biết tên người dùng
    rater_user_id: UUID | None = None
    rating: Literal["POSITIVE", "NEGATIVE"]
    reason_code: FeedbackReason | None = None
    comment: str | None = None
    corrected_answer: str | None = None
    # Lần ghi gần nhất: đánh giá lại (luồng phụ 2.1) cập nhật dòng cũ và đẩy mốc này lên
    rated_at: datetime


class InteractionItem(BaseModel):
    id: UUID
    conversation_id: UUID
    message_id: UUID | None = None
    route: InteractionBranch
    intent: str | None = None
    intent_confidence: float | None = None
    # Đã che PII lúc ghi (mask_pii, UC040) — không phải câu gốc của khách
    user_query: str | None = None
    # Câu khách đã nhận khi lượt TRẢ LỜI được; None khi từ chối (câu từ chối là mẫu theo lý do)
    answer_text: str | None = None
    refused: bool
    refusal_reason: RefusalReason | None = None
    # Câu ĐÃ SINH nhưng bị huỷ vì không bám nguồn — khách CHƯA TỪNG nhận (UC023 8.2). Chỉ có ở lượt
    # LOW_CONFIDENCE sau hậu kiểm; lượt từ chối khác không có câu nào bị huỷ.
    discarded_answer: str | None = None
    # Hai điểm khác nhau: độ liên quan đoạn ↔ câu hỏi (trước sinh) và độ bám nguồn của câu trả lời
    # (sau sinh). Truy hồi tốt mà mô hình vẫn bịa là trường hợp có thật (V209).
    retrieval_top_score: float | None = None
    groundedness_score: float | None = None
    model_name: str
    model_version: str | None = None
    prompt_tokens: int
    completion_tokens: int
    cost_vnd: float
    latency_ms: int | None = None
    # Khoá ``<chặng>_ms`` như TurnRecord (V216); lượt ghi trước V216 là {}
    latency_breakdown: dict[str, int] = Field(default_factory=dict)
    status: Literal["SUCCESS", "FAILED", "TIMEOUT"]
    llm_called: bool
    degraded: bool
    handoff: bool
    cached: bool
    citations: list[InteractionCitation] = Field(default_factory=list)
    # Mới nhất trước; tối đa một dòng của khách và một dòng mỗi nhân viên (uq_feedback_rater)
    feedback: list[InteractionFeedback] = Field(default_factory=list)
    created_at: datetime


class InteractionPage(BaseModel):
    items: list[InteractionItem]
    total: int
    page: int
    size: int


# ── Tín hiệu chất lượng — UC027 bước 7 ───────────────────────────────────────


class TyLe(BaseModel):
    """Một tỉ lệ luôn đi kèm tử số và MẪU SỐ — để không ai đọc nhầm nó chia cho cái gì."""

    tu_so: int
    mau_so: int
    gia_tri: float | None  # None khi mẫu số = 0, không phải 0


class DanhGiaPhia(BaseModel):
    rater_type: Literal["CUSTOMER", "AGENT", "AUTO_EVAL"]
    # mẫu số = số lượt CÓ đánh giá từ phía này, KHÔNG phải tổng số lượt (đặc tả UC027)
    ty_le_tich_cuc: TyLe
    che_theo_ly_do: dict[str, int]


class QualitySummary(BaseModel):
    """Bảy tín hiệu chất lượng trong một cửa sổ thời gian — mỗi tín hiệu ghi rõ tần suất đo."""

    tu: datetime
    den: datetime
    so_luot: int
    so_luot_loi: int
    # Bốn tín hiệu rẻ — 100% lượt
    ty_le_tu_choi: TyLe
    ty_le_suy_giam: TyLe
    ty_le_chuyen_giao: TyLe
    do_phu_trich_dan: TyLe
    # KPI §1.6 ≥ 55%
    ty_le_khong_goi_llm: TyLe
    # Hậu kiểm — 100% lượt có sinh câu trả lời
    groundedness_trung_binh: float | None
    tu_choi_theo_ly_do: dict[str, int]
    # Người đánh giá (khi có) và bộ chấm LLM (mẫu 5%)
    danh_gia: list[DanhGiaPhia]


# ── Kho tri thức — UC020 (SCR030–SCR032), nháp docs/contracts/uc020-quan-ly-kho.md ───────────
# Giữ đúng tên trường của ``DocumentDetailResponse`` / ``ChunkPageResponse`` trong hợp đồng, THÊM
# các trường giao diện cần — không đổi, không bỏ trường nào.


class DocumentDetail(BaseModel):
    """Một tài liệu cho SCR030/SCR031. Không có ``file_path`` — đường dẫn kho S3 là chi tiết nội
    bộ."""

    id: UUID
    title: str
    status: Literal["PENDING", "PROCESSING", "READY", "FAILED", "ARCHIVED"]
    source_type: str
    uploaded_by: UUID | None
    chunk_count: int
    created_at: datetime
    description: str | None
    language: str
    file_name: str | None
    mime_type: str | None
    file_size_bytes: int | None
    version: int
    error_message: str | None
    indexed_at: datetime | None
    updated_at: datetime
    # Dòng này là bản bóng nạp lại của tài liệu nào (ADR-0031).
    replaces_document_id: UUID | None
    # Bản bóng ĐANG nạp lại tài liệu này — job_id để xem tiến độ.
    reindex_document_id: UUID | None
    # Khách hàng mà tài liệu mang dữ liệu cá nhân của họ (V214) — UC041 xoá theo khoá này.
    contact_id: UUID | None = None


class DocumentPage(BaseModel):
    items: list[DocumentDetail]
    total: int
    page: int
    size: int


class ChunkItem(BaseModel):
    """Một đoạn cho người đọc — KHÔNG có ``embedding`` (đặc tả UC020 bước 4: hiện mô hình nhúng)."""

    chunk_id: UUID
    chunk_index: int
    content: str
    heading: str | None
    page_number: int | None
    token_count: int
    embedding_model: str
    embedding_version: str
    has_vector: bool


class ChunkPage(BaseModel):
    items: list[ChunkItem]
    total: int
    page: int
    size: int


class DocumentMetadataUpdate(BaseModel):
    """``PATCH`` siêu dữ liệu — ``title``, ``description``, ``contact_id``; KHÔNG đụng chỉ mục
    vector.

    ``contact_id`` (Ngày 12, V214): gắn tài liệu với khách hàng mà nó chứa dữ liệu cá nhân (hợp
    đồng, báo giá riêng) để UC041 xoá được; ``null`` thì gỡ liên kết. Chỉ là định danh — tenant vẫn
    lấy từ ``X-Tenant-Id``, và java-core là bên biết ``contact_id`` nào thuộc tenant nào.

    ``language`` không sửa được: nó quyết định cách tách từ lúc nạp, đổi nó là nạp lại. Trường vắng
    mặt thì giữ nguyên; ``description: null`` thì xoá mô tả (phân biệt bằng ``model_fields_set``).
    Cùng giới hạn độ dài và cùng chuẩn hoá NFC như lúc tải lên (``KbDocumentCreate``).
    """

    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=3, max_length=255)
    description: str | None = Field(default=None, max_length=500)
    contact_id: UUID | None = None

    @field_validator("title", "description", mode="before")
    @classmethod
    def _nfc_roi_strip(cls, v: object) -> object:
        if isinstance(v, str):
            return unicodedata.normalize("NFC", v).strip()
        return v

    @field_validator("title")
    @classmethod
    def _tieu_de_khong_null(cls, v: str | None) -> str:
        if v is None:
            raise ValueError("title không được null — bỏ trường đi nếu không sửa")
        return v


class ReindexAccepted(BaseModel):
    """Bám ``ActionSuccessResponse`` + trường thêm. ``job_id`` là bản bóng MỚI (ADR-0031)."""

    success: Literal[True] = True
    message: str
    document_id: UUID
    job_id: UUID
    version: int
    status: Literal["PENDING"] = "PENDING"


class ReindexTenantAccepted(BaseModel):
    """``ReindexResponse`` của hợp đồng."""

    tenant_id: UUID
    status: Literal["ACCEPTED"] = "ACCEPTED"
    total_documents: int


class DocumentDeleted(BaseModel):
    """Phản hồi gỡ. Hai trường cuối cho java-core trả hạn mức tồn kho (ADR-0023 (f)).

    ``quota_released``: lượt gỡ NÀY vừa chuyển một tài liệu ĐƯỢC ĐẾM sang ``ARCHIVED`` — java-core
    trừ 1 ``DOCUMENT`` và ``file_size_bytes`` ``STORAGE_MB``. ``False`` khi tài liệu đã gỡ từ trước
    (gỡ lại là luỹ đẳng, không được trả hai lần) và khi đó là bản bóng nạp lại đã hỏng: bản bóng chỉ
    thế chỗ bản cũ trong bộ đếm lúc nó READY (ADR-0031), chưa READY thì chưa từng được đếm.
    """

    success: Literal[True] = True
    message: str
    chunks_deleted: int
    file_size_bytes: int | None = None
    quota_released: bool = False



# ── Tóm tắt hội thoại — UC026 (Ngày 12) ──────────────────────────────────────
# ``POST /v1/ai/summarize`` — đã có trong docs/openapi/ai-service-to-java-core.yaml. Nháp sửa
# (trigger theo enum V114, thêm generatedAt) ở docs/contracts/uc026-uc041-tom-tat-va-xoa-du-lieu.md.

SummaryTrigger = Literal["HANDOFF", "CLOSING", "TURN_THRESHOLD", "MANUAL"]


class SummarizeMessage(BaseModel):
    # sender theo engagement.messages.sender_type (V107).
    sender: Literal["CUSTOMER", "BOT", "AGENT", "SYSTEM"]
    text: str = Field(max_length=20_000)
    created_at: datetime | None = None


class SummarizeRequest(BaseModel):
    """java-core gửi kèm lịch sử — đường đồng bộ cho nút "tóm tắt lại" (trigger ``MANUAL``)."""

    model_config = ConfigDict(extra="forbid")

    conversation_id: UUID
    trigger: SummaryTrigger = "MANUAL"
    messages: list[SummarizeMessage] = Field(min_length=1, max_length=2_000)


class SummarizeResponse(BaseModel):
    """Bốn phần + ảnh chụp phiên bản model. java-core ghi nguyên vào
    ``engagement.conversations``."""

    model_config = ConfigDict(populate_by_name=True)

    trigger: SummaryTrigger
    main_need: str = Field(alias="mainNeed")
    provided_info: str = Field(alias="providedInfo")
    unresolved_issues: str = Field(alias="unresolvedIssues")
    next_steps: str = Field(alias="nextSteps")
    model_version: str = Field(alias="modelVersion")
    summary_text: str = Field(alias="summaryText")
    generated_at: datetime = Field(alias="generatedAt")
    interaction_id: UUID | None = Field(default=None, alias="interactionId")


# ── Xoá dữ liệu cá nhân — UC041 (Ngày 12) ────────────────────────────────────
# Hình dạng mục bám ``MucXoa`` của dashboard-api.yaml (SCR055/SCR057) để java-core chép thẳng vào
# tiến độ ``platform.data_erasure_requests.progress`` mà không phải dịch.


class ErasureItem(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    target_schema: str = Field(alias="targetSchema")
    target_table: str = Field(alias="targetTable")
    action: Literal["DELETE", "ANONYMIZE", "KEEP_AGGREGATE"]
    status: Literal["DONE", "FAILED"]
    affected_rows: int = Field(alias="affectedRows")
    error_code: str | None = Field(default=None, alias="errorCode")


class ErasureResult(BaseModel):
    """``COMPLETED`` chỉ khi MỌI mục ``DONE``. ``PARTIALLY_FAILED`` thì java-core gọi lại — endpoint
    luỹ đẳng: phần đã xoá trả 0 dòng, phần hỏng được làm lại (đặc tả UC041 luồng phụ 8.1)."""

    model_config = ConfigDict(populate_by_name=True)

    contact_id: UUID = Field(alias="contactId")
    status: Literal["COMPLETED", "PARTIALLY_FAILED"]
    items: list[ErasureItem]
    # Giới hạn PHẢI hiện cho người duyệt (đặc tả UC041 bước 6) — java-core hiển thị nguyên văn.
    note: str
    # Hạn mức tồn kho (ADR-0023) mà lượt này vừa giải phóng — java-core trừ ``DOCUMENT`` và
    # ``STORAGE_MB`` theo đúng hai số này, như ``quotaReleased`` của đường gỡ UC020. Gọi lại thì 0
    # (tài liệu đã mất).
    released_documents: int = Field(default=0, alias="releasedDocuments")
    released_storage_bytes: int = Field(default=0, alias="releasedStorageBytes")


# ── UC040 bước 8 — cảnh báo an toàn phía AI (java-core gộp với audit_logs CRITICAL) ─────────────


class SafetyEventItem(BaseModel):
    """Một cảnh báo an toàn — hợp đồng ``SafetyEventItem`` (docs/openapi/ai-service-to-java-core.yaml).

    ``evidence`` chỉ là trích đoạn NGẮN đã che PII, không phải nguyên văn nội dung tấn công."""

    event_id: UUID
    event_type: Literal[
        "PROMPT_INJECTION_INPUT", "PROMPT_INJECTION_TOOL_RESULT", "PROMPT_INJECTION_DOCUMENT",
        "CROSS_TENANT_PROBE", "INTERNAL_DATA_PROBE", "TOOL_CALL_BLOCKED",
    ]
    severity: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    threat_surface: Literal["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8"] | None = None
    conversation_id: UUID | None = None
    interaction_id: UUID | None = None
    detector: str
    action_taken: Literal["TREATED_AS_DATA", "BLOCKED", "REFUSED", "ESCALATED"]
    evidence: dict[str, str] = Field(default_factory=dict)
    occurred_at: datetime
    # Trường cũ của hợp đồng, giữ cho bên đọc phiên bản trước — = event_type
    reason: str


class TopicClusterItem(BaseModel):
    """Một cụm chủ đề của một kỳ (UC038). ``label`` do máy sinh trên nội dung khách — chỉ hiển thị."""

    cluster_id: UUID
    label: str
    size: int


class TopicClusterAssignment(BaseModel):
    conversation_id: UUID
    cluster_id: UUID


class TopicClusterRun(BaseModel):
    """Kỳ phân cụm mới nhất — hợp đồng ``TopicClusterRun`` (docs/openapi/ai-service-to-java-core.yaml).

    Kỳ bị bỏ qua cũng trả về (``status`` + ``skip_reason``) để màn hình nói được VÌ SAO chưa có cụm.
    Khi đó ``clusters`` và ``assignments`` rỗng."""

    run_id: UUID
    started_at: datetime
    finished_at: datetime | None = None
    window_from: datetime
    window_to: datetime
    conversation_count: int
    min_conversations: int
    status: Literal["DONE", "SKIPPED", "FAILED"]
    skip_reason: Literal["TOO_FEW_CONVERSATIONS", "EMBED_UNAVAILABLE", "CLUSTER_SERVICE_ERROR"] | None = None
    vector_source: str | None = None
    k: int | None = None
    silhouette: float | None = None
    naming_method: str | None = None
    clusters: list[TopicClusterItem] = Field(default_factory=list)
    assignments: list[TopicClusterAssignment] = Field(default_factory=list)


# ── Chấm điểm Lead ────────────────────────────────────────────────────────────


class LeadScoreFactor(BaseModel):
    name: str
    contribution: int
    value: str | None = None


class LeadScoreExtracted(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    interested_product: str | None = Field(default=None, alias="interestedProduct")
    budget_vnd: float | None = Field(default=None, alias="budgetVnd")
    urgency: Literal["LOW", "MEDIUM", "HIGH"] | None = None


class LeadScoreRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    conversation_id: UUID | None = None
    messages: list[SummarizeMessage] = Field(default_factory=list, max_length=200)
    contact_has_phone: bool = False
    contact_has_email: bool = False
    interested_product: str | None = None
    budget_min: float | None = None
    budget_max: float | None = None
    urgency: Literal["LOW", "MEDIUM", "HIGH"] | None = None


class LeadScoreResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    score: int = Field(ge=0, le=100)
    model_version: str = Field(alias="modelVersion", max_length=50)
    confidence: Literal["LOW", "MEDIUM", "HIGH"]
    top_factors: list[LeadScoreFactor] = Field(alias="topFactors")
    features: dict[str, object]
    extracted: LeadScoreExtracted = Field(default_factory=LeadScoreExtracted)
    computed_at: datetime = Field(alias="computedAt")
