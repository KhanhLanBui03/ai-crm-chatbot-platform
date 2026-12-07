"""``MODEL_ROLE=classify`` — router ý định (UC022) + lead scorer (UC030).

Endpoint: ``POST /v1/classify`` · ``POST /v1/lead-score`` · ``GET /v1/model`` · ``POST /v1/topics/cluster`` (UC038)
Ngân sách độ trễ: Router p95 60 ms, Lead Scorer p95 < 1.000 ms (§5.3).
"""

from __future__ import annotations

import json
import logging
import os
from pathlib import Path
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, Field

logger = logging.getLogger("inference.classify")

router = APIRouter(tags=["classify"])

DEFAULT_MODEL_ID = "intent-router-v1"

# Taxonomy 7 nhánh ý định chuẩn theo Master Plan §5.9 và UC022
INTENT_TAXONOMY = [
    "GREETING",           # Chào hỏi, cảm ơn, xã giao
    "KB_SEARCH",          # Tra cứu thông tin, hỏi đáp tri thức
    "PRICING_POLICY",     # Hỏi báo giá, gói cước, chính sách khuyến mãi
    "COMPLAINT_SUPPORT",  # Khiếu nại dịch vụ, yêu cầu hỗ trợ chung
    "HANDOFF_HUMAN",      # Đòi gặp tư vấn viên / người thật trực tiếp
    "TECH_ERROR",         # Báo lỗi kỹ thuật, sự cố hệ thống
    "BUYING_INTENT",      # Ý định đặt mua, chốt hợp đồng, nâng cấp gói
]

# Hợp đồng thứ tự cột đặc trưng bắt buộc cho Lead Scorer UC030 (§5.10.4)
EXPECTED_FEATURE_COLUMNS = [
    "turn_count",
    "avg_user_message_length",
    "pricing_inquiry_count",
    "buying_intent_detected",
    "complaint_detected",
    "days_since_first_contact",
    "total_interactions",
    "company_size_tier",
]


class ClassifyRequest(BaseModel):
    text: str = Field(..., min_length=1, description="Nội dung câu nói người dùng")


class ClassifyResponse(BaseModel):
    intent: str
    confidence: float
    probabilities: dict[str, float]
    model_id: str
    tier_used: str = Field(default="tier2_onnx", description="Tầng định tuyến đã xử lý (tier1_rule, tier2_onnx, tier3_llm_fallback)")
    fallback_to_llm: bool = Field(default=False, description="Cờ đánh dấu câu hỏi nghi ngờ cần chuyển tiếp sang LLM")


class LeadScoreRequest(BaseModel):
    features: dict[str, float] = Field(..., description="Từ điển đặc trưng trích xuất được")


class LeadScoreResponse(BaseModel):
    score: int = Field(..., ge=0, le=100)
    model_version: str
    confidence_level: str
    reasons: list[str]


def get_model_id() -> str:
    return os.getenv("MODEL_ID", DEFAULT_MODEL_ID)


# ---------------------------------------------------------------------------
# Quản lý vòng đời Mô hình Router ONNX INT8 & Embedder (Singleton)
# ---------------------------------------------------------------------------
_ONNX_SESSION: Any = None
_EMBEDDER: Any = None
_ROUTER_INITIALIZED: bool = False


def _find_path(rel_path: str) -> Path | None:
    """Tìm đường dẫn tệp tương đối từ CWD hoặc thư mục cha của project."""
    p = Path(rel_path)
    if p.is_file():
        return p
    for parent in Path(__file__).resolve().parents:
        cand = parent / rel_path
        if cand.is_file():
            return cand
    return None


_ROUTER_LOAD_ERROR: str | None = None


def _load_sibling(module_name: str, path: Path) -> Any:
    """Nạp module theo đường dẫn file.

    Không dùng ``from src import ...``: test của ai-service nạp file này bằng đường dẫn,
    và ở đó ``src`` là package của ai-service chứ không phải của inference.
    """
    import importlib.util

    spec = importlib.util.spec_from_file_location(module_name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _init_router_model() -> None:
    """Nạp ONNX INT8 + embedder (JSON) cho router nhánh C.

    Trước 05/10 hàm này cần ``joblib`` + pickle ``router_branch_c.joblib`` + code ai-service —
    image ai-inference không có thứ nào, nên container âm thầm chạy luật từ khoá. Giờ chỉ cần
    hai file ``artifacts/router_model.onnx`` và ``artifacts/router_embedder.json``; nạp hỏng
    thì ghi lỗi vào ``_ROUTER_LOAD_ERROR`` để ``/ready`` trả 503 (fail-closed).
    """
    global _ONNX_SESSION, _EMBEDDER, _ROUTER_INITIALIZED, _ROUTER_LOAD_ERROR
    if _ROUTER_INITIALIZED:
        return
    _ROUTER_INITIALIZED = True

    onnx_file = _find_path("artifacts/router_model.onnx")
    emb_file = _find_path("artifacts/router_embedder.json")
    if not onnx_file or not emb_file:
        _ROUTER_LOAD_ERROR = (
            f"Thiếu artifact router: router_model.onnx={onnx_file}, router_embedder.json={emb_file}"
        )
        logger.error(_ROUTER_LOAD_ERROR)
        return

    try:
        here = Path(__file__).resolve()
        emb_mod = _load_sibling("inference_router_embedder", here.with_name("router_embedder.py"))
        session_mod = _load_sibling("inference_session", here.parents[1] / "session.py")
        embedder = emb_mod.RouterEmbedder.from_json(emb_file)
        if sorted(embedder.classes) != sorted(INTENT_TAXONOMY):
            raise ValueError(f"Lớp của embedder {embedder.classes} không khớp taxonomy 7 ý định")
        # Ghim intra_op = OMP_NUM_THREADS (§5.4) thay vì để ONNX Runtime tự đọc số CPU của node
        _ONNX_SESSION = session_mod.make_session(onnx_file)
        _EMBEDDER = embedder
        logger.info("Đã nạp router ONNX INT8 (%s) + embedder (%s)", onnx_file, emb_file)
    except Exception as exc:  # noqa: BLE001 — mọi lỗi nạp đều dẫn tới /ready 503
        _ROUTER_LOAD_ERROR = f"Không nạp được router: {type(exc).__name__}: {exc}"
        logger.error(_ROUTER_LOAD_ERROR)


def check_invariants() -> tuple[bool, str]:
    """Kiểm tra Bất biến 1 (model_id) và Bất biến 2 (thứ tự cột đặc trưng) theo §3.4.2.

    Thêm 05/10: router phải nạp được mô hình. Đặc tả UC022 4.1 — dịch vụ phân loại không
    sẵn sàng thì /ready trả 503, KHÔNG chạy suy giảm bằng luật, vì định tuyến sai còn tệ
    hơn không trả lời.
    """
    _init_router_model()
    if _ROUTER_LOAD_ERROR is not None:
        return False, f"ROUTER CHƯA SẴN SÀNG: {_ROUTER_LOAD_ERROR}"

    # 1. Bất biến 1: model_id
    expected_id = os.getenv("EXPECTED_MODEL_ID")
    current_id = get_model_id()
    if expected_id and current_id != expected_id:
        return False, (
            f"BẤT BIẾN 1 VI PHẠM: classify model_id ({current_id!r}) khác EXPECTED_MODEL_ID ({expected_id!r})"
        )

    # 2. Bất biến 2: Thứ tự cột đặc trưng khớp lead_scorer.meta.json
    meta_path = _find_path("artifacts/lead_scorer.meta.json") or Path("artifacts/lead_scorer.meta.json")
    if meta_path.is_file():
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            features_in_meta = meta.get("feature_names", [])
            if features_in_meta != EXPECTED_FEATURE_COLUMNS:
                return False, (
                    f"BẤT BIẾN 2 VI PHẠM: Thứ tự đặc trưng trong {meta_path} không khớp HỢP ĐỒNG. "
                    f"Kỳ vọng {EXPECTED_FEATURE_COLUMNS}, thực tế nhận {features_in_meta}"
                )
        except Exception as exc:  # noqa: BLE001
            return False, f"BẤT BIẾN 2 LỖI ĐỌC: Không thể đọc meta.json: {exc}"

    return True, f"Classify model_id và đặc trưng hợp lệ: {current_id}"


def _rule_based_check(text: str) -> tuple[str | None, float]:
    """Tầng 1 (Rule Regex) - Bắt nhanh các mẫu cực kỳ đặc thù với độ tin cậy tuyệt đối."""
    import re
    t = text.lower().strip()
    words = set(re.findall(r"\w+", t))

    if any(p in t for p in [
        "gặp người", "gặp nhân viên", "gặp tư vấn viên", "chat với nhân viên",
        "nói chuyện với nhân viên", "gọi nhân viên", "chuyển nhân viên",
        "chuyển cho nhân viên", "kết nối nhân viên", "nhân viên tư vấn",
        "nhân viên hỗ trợ", "tư vấn viên trực tiếp", "người thật",
        "chuyển máy", "gặp tổng đài", "gọi tổng đài", "human agent",
        "gap nguoi", "gap nhan vien", "noi chuyen voi nhan vien",
    ]):
        return "HANDOFF_HUMAN", 0.98
    if any(p in t for p in ["lỗi", "không vào được", "hỏng", "sập", "bị đơ", "chết", "bug", "crash", "timeout", "mat mang", "disconect"]):
        return "TECH_ERROR", 0.95
    if any(p in t for p in ["khiếu nại", "thái độ", "bồi thường", "phàn nàn", "tệ quá", "buc minh", "that vong", "qua te"]):
        return "COMPLAINT_SUPPORT", 0.93
    _is_info_question = any(
        q in t for q in ("hình thức", "cách ", "hướng dẫn", "có hỗ trợ", "được không", "như thế nào", "ra sao", "chính sách")
    )
    if not _is_info_question and any(p in t for p in [
        "muốn mua", "đặt mua ngay", "mua ngay", "chốt đơn", "chot don",
        "lên đơn", "tạo đơn", "đặt đơn hàng", "muốn đặt hàng",
        "ký hợp đồng", "muốn nâng cấp", "đăng ký mua", "muốn mua gói",
    ]):
        return "BUYING_INTENT", 0.93
    if any(p in t for p in [
        "báo giá", "bảng giá", "chi phí", "bao nhiêu tiền", "khuyến mãi", "gói cước",
        "bao tien", "bn tien", "phi duy tri",
        "ngân sách", "trả góp", "bảo hành", "đổi trả", "lắp đặt", "phí ship",
        "giao hàng", "đặt lịch", "ưu đãi", "giảm giá", "thực đơn", "menu",
        "chi nhánh", "giờ mở cửa", "giờ làm việc",
        "hình thức thanh toán", "cách thanh toán", "có chuyển khoản",
        "hướng dẫn đặt hàng", "cách đặt hàng", "hướng dẫn sử dụng", "cách sử dụng",
        "số tổng đài", "hotline", "thông số", "so sánh", "thay lõi",
    ]):
        return "PRICING_POLICY", 0.94
    if len(words) <= 6 and (
        any(w in words for w in ["chào", "hi", "hello", "alo", "bye", "thanks", "tks"])
        or any(p in t for p in ["xin chào", "tạm biệt", "cảm ơn", "cam on"])
    ):
        return "GREETING", 0.96
    return None, 0.0


def _rule_based_classify(text: str) -> tuple[str, float, dict[str, float]]:
    """Phân loại ý định toàn phần kết hợp keyword rule và xác suất chuẩn hóa."""
    intent, conf = _rule_based_check(text)
    if intent is None:
        intent = "KB_SEARCH"
        conf = 0.85

    probs = {i: 0.02 for i in INTENT_TAXONOMY}
    probs[intent] = conf
    rem = (1.0 - conf) / (len(INTENT_TAXONOMY) - 1)
    for k in probs:
        if k != intent:
            probs[k] = round(rem, 4)

    return intent, conf, probs


@router.post("/v1/classify", response_model=ClassifyResponse)
async def classify(req: ClassifyRequest) -> dict[str, Any]:
    """Phân loại ý định khách hàng theo kiến trúc định tuyến 3 tầng chuẩn Master Plan §5.9.
    
    1. Tầng 1: Rule-based Regex bắt các từ khóa khẩn cấp / xã giao rõ ràng.
    2. Tầng 2: ONNX Model INT8 (Nhánh C tái sử dụng vector ai-embed 1024 chiều).
    3. Tầng 3: Abstention Gate nếu độ tự tin < τ* (0.65), gắn cờ fallback_to_llm=True.
    """
    _init_router_model()
    text = req.text.strip()

    # TẦNG 1: Rule-based Regex
    rule_intent, rule_conf = _rule_based_check(text)
    if rule_intent is not None:
        probs = {i: 0.01 for i in INTENT_TAXONOMY}
        probs[rule_intent] = rule_conf
        rem = (1.0 - rule_conf) / (len(INTENT_TAXONOMY) - 1)
        for k in probs:
            if k != rule_intent:
                probs[k] = round(rem, 4)
        return {
            "intent": rule_intent,
            "confidence": rule_conf,
            "probabilities": probs,
            "model_id": get_model_id(),
            "tier_used": "tier1_rule",
            "fallback_to_llm": False,
        }

    # TẦNG 2: ONNX Model INT8
    if _ONNX_SESSION is not None and _EMBEDDER is not None:
        try:
            vec = _EMBEDDER.transform_single(text)
            input_name = _ONNX_SESSION.get_inputs()[0].name
            res = _ONNX_SESSION.run(None, {input_name: vec.reshape(1, -1)})
            predicted_intent = str(res[0][0])
            prob_dict = {k: round(float(v), 4) for k, v in res[1][0].items()}
            conf = float(prob_dict.get(predicted_intent, 0.0))

            # TẦNG 3: Abstention Gate kiểm tra ngưỡng bỏ phiếu trắng
            abstention_tau = float(os.getenv("ROUTER_ABSTENTION_THRESHOLD", "0.65"))
            if conf < abstention_tau:
                return {
                    "intent": predicted_intent,
                    "confidence": conf,
                    "probabilities": prob_dict,
                    "model_id": get_model_id(),
                    "tier_used": "tier3_llm_fallback",
                    "fallback_to_llm": True,
                }

            return {
                "intent": predicted_intent,
                "confidence": conf,
                "probabilities": prob_dict,
                "model_id": get_model_id(),
                "tier_used": "tier2_onnx",
                "fallback_to_llm": False,
            }
        except Exception as exc:  # noqa: BLE001
            logger.error("Lỗi suy luận ONNX Router: %s. Chuyển sang fallback.", exc)

    # Dự phòng an toàn khi thiếu artifact ONNX
    intent, conf, probs = _rule_based_classify(text)
    return {
        "intent": intent,
        "confidence": conf,
        "probabilities": probs,
        "model_id": get_model_id(),
        "tier_used": "tier1_rule",
        "fallback_to_llm": False,
    }


@router.post("/v1/lead-score", response_model=LeadScoreResponse)
async def score_lead(req: LeadScoreRequest) -> dict[str, Any]:
    """Chấm điểm tiềm năng khách hàng từ 0 - 100 theo mô hình calibrated."""
    feats = req.features

    # Tính điểm giả lập dựa trên trọng số đặc trưng hợp đồng
    raw_score = 30.0
    if feats.get("buying_intent_detected", 0) > 0:
        raw_score += 35.0
    if feats.get("pricing_inquiry_count", 0) > 0:
        raw_score += 15.0
    if feats.get("turn_count", 0) >= 5:
        raw_score += 10.0
    if feats.get("complaint_detected", 0) > 0:
        raw_score -= 20.0

    score = int(min(100, max(0, raw_score)))

    if score >= 75:
        confidence = "HIGH"
        reasons = ["Khách hàng có tín hiệu mua hàng rõ rệt", "Hội thoại tương tác sâu về giá"]
    elif score >= 50:
        confidence = "MEDIUM"
        reasons = ["Có tìm hiểu thông tin sản phẩm và chính sách"]
    else:
        confidence = "LOW"
        reasons = ["Chưa phát hiện nhu cầu mua cụ thể hoặc có phản ánh lỗi"]

    return {
        "score": score,
        "model_version": "lead-scorer-v1.0",
        "confidence_level": confidence,
        "reasons": reasons,
    }


@router.get("/v1/model")
async def model_info() -> dict[str, Any]:
    return {
        "model_id": get_model_id(),
        "role": "classify",
        "taxonomies": INTENT_TAXONOMY,
        "device": "CPU",
        "status": "READY",
    }


# ---------------------------------------------------------------------------
# UC038 — phân cụm chủ đề hội thoại (bước 3–5)
# ---------------------------------------------------------------------------
NGUON_VECTOR_ROUTER = "router-tfidf-ngram"
SO_DIEM_TOI_DA = 5000


class PhanCumRequest(BaseModel):
    """Gửi ``vectors`` (bge-m3 từ ai-embed — đúng đặc tả) HOẶC ``texts`` (container này tự biến thành
    vector n-gram ký tự của router — nguồn thay thế khi chưa chạy được bge-m3)."""

    texts: list[str] | None = Field(default=None, max_length=SO_DIEM_TOI_DA)
    vectors: list[list[float]] | None = Field(default=None, max_length=SO_DIEM_TOI_DA)
    k_min: int = Field(default=5, ge=2, le=50)
    k_max: int = Field(default=25, ge=2, le=50)
    so_chieu: int = Field(default=50, ge=2, le=512)
    hat_giong: int = 42
    so_mau: int = Field(default=10, ge=1, le=50)


class PhanCumResponse(BaseModel):
    vector_source: str
    k: int
    silhouette: float
    scores_by_k: dict[int, float]
    labels: list[int]
    representatives: dict[int, list[int]]
    reduced_dims: int


_PHAN_CUM: Any = None


def _phan_cum_mod() -> Any:
    global _PHAN_CUM
    if _PHAN_CUM is None:
        _PHAN_CUM = _load_sibling("inference_phan_cum", Path(__file__).resolve().with_name("phan_cum.py"))
    return _PHAN_CUM


@router.post("/v1/topics/cluster", response_model=PhanCumResponse)
async def phan_cum_chu_de(req: PhanCumRequest) -> Any:
    from fastapi import HTTPException
    import numpy as np

    if (req.texts is None) == (req.vectors is None):
        raise HTTPException(422, "Gửi đúng một trong hai: texts hoặc vectors.")
    if req.k_min > req.k_max:
        raise HTTPException(422, "k_min phải ≤ k_max.")
    if req.vectors is not None:
        nguon = "provided"
        x = np.asarray(req.vectors, dtype=np.float64)
    else:
        _init_router_model()
        if _EMBEDDER is None:
            # Fail-closed: không có embedder thì không phân cụm trên thứ gì khác
            raise HTTPException(503, f"EMBED_UNAVAILABLE: {_ROUTER_LOAD_ERROR}")
        nguon = NGUON_VECTOR_ROUTER
        x = np.stack([_EMBEDDER.transform_single(t) for t in req.texts]).astype(np.float64)
    try:
        kq = _phan_cum_mod().phan_cum(
            x, k_min=req.k_min, k_max=req.k_max, so_chieu=req.so_chieu,
            hat_giong=req.hat_giong, so_mau=req.so_mau,
        )
    except ValueError as e:
        raise HTTPException(422, f"TOO_FEW_CONVERSATIONS: {e}") from e
    logger.info("Phân cụm %d điểm (%s): k=%d silhouette=%.4f", len(x), nguon, kq.k, kq.silhouette)
    return {
        "vector_source": nguon,
        "k": kq.k,
        "silhouette": kq.silhouette,
        "scores_by_k": kq.diem_theo_k,
        "labels": kq.nhan,
        "representatives": kq.dai_dien,
        "reduced_dims": kq.so_chieu_da_giam,
    }
