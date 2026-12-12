"""Chấm điểm tiềm năng khách hàng — đồng bộ qua ``POST /v1/ai/score-lead``. [PRODUCTION]"""

from fastapi import APIRouter

from src.ai import service
from src.ai.schemas import LeadScoreRequest, LeadScoreResponse
from src.api.deps import TenantIdDep, TraceIdDep

router = APIRouter(tags=["cham-diem-lead"])


@router.post(
    "/ai/score-lead",
    response_model=LeadScoreResponse,
    operation_id="scoreLead",
    responses={401: {"description": "TENANT_CONTEXT_MISSING"}},
)
async def cham_diem_lead(
    yeu_cau: LeadScoreRequest, tenant_id: TenantIdDep, trace_id: TraceIdDep
) -> LeadScoreResponse:
    _ = trace_id
    return await service.score_lead(tenant_id, yeu_cau)
