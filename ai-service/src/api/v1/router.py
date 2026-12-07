"""Gom mọi endpoint của v1 vào một router.

MẪU. Đặt phiên bản ngay trong đường dẫn (``/v1``) từ đầu: đổi giao ước sau này mà không có
chỗ để tăng phiên bản là tự khoá tay mình.

Gateway định tuyến ``/ai/v1/**`` tới ``lb://ai-service`` và cắt tiền tố ``/ai``
(xem gateway/src/main/resources/application.yml).
"""

from fastapi import APIRouter

from src.api.v1.endpoints import (
    an_toan,
    cham_diem,
    chat,
    chu_de,
    documents,
    feedback,
    kho,
    rieng_tu,
    tom_tat,
)

api_router = APIRouter()

api_router.include_router(chat.router)  # /v1/ai/chat — UC022
api_router.include_router(documents.router)  # /v1/ai/kb/documents — UC018 · /ingestion-jobs — UC019
# /v1/ai/feedback · /v1/ai-interactions/{id}/feedback — UC027 · /v1/knowledge-gaps — UC025
# /v1/ai/quality — UC027 · GET /v1/ai-interactions — SCR036 (đợt GD2)
api_router.include_router(feedback.router)
# /v1/documents · /chunks · PATCH · /reindex · DELETE · /v1/ai/kb/reindex — UC020 (Ngày 11)
api_router.include_router(kho.router)
api_router.include_router(tom_tat.router)  # /v1/ai/summarize — UC026 (Ngày 12)
api_router.include_router(cham_diem.router)  # /v1/ai/score-lead — chấm điểm tiềm năng
api_router.include_router(rieng_tu.router)  # /v1/ai/privacy/contacts/{id} — UC041 (Ngày 12)
api_router.include_router(chu_de.router)  # /v1/topic-clusters/latest — UC038 bước 7, chỉ java-core gọi
api_router.include_router(an_toan.router)  # /v1/safety-events (tiền tố /v1 gắn ở main.py) — UC040 bước 8, chỉ java-core gọi

# TODO: scoring
# Đặc tả giao ước: docs/openapi/ai-service-to-java-core.yaml (hạn chốt 07/09)
#
# LƯU Ý: health và metrics KHÔNG nằm ở đây. Chúng là bề mặt vận hành, không phải giao ước
# nghiệp vụ, nên không bị đánh phiên bản — xem src/api/main.py. Docker Compose và Prometheus
# gọi thẳng /health và /metrics.
