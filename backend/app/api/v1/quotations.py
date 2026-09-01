from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Annotated, Optional

from app.application.dtos.quotation_dtos import CreateQuotationRequest, QuotationResponse
from app.application.services.quotation_service import QuotationService
from app.application.services.freight_service import FreightService
from app.application.services.pricing_service import PricingService
from app.application.use_cases.create_quotation_use_case import CreateQuotationUseCase
from app.infrastructure.auth.dependencies import (
    AdminRole,
    get_current_customer,
    require_admin_role,
)
from app.infrastructure.database.session import get_session
from app.infrastructure.repositories.quotation_repository_impl import SQLAlchemyQuotationRepository
from app.infrastructure.repositories.freight_repository_impl import SQLAlchemyFreightRepository
from app.infrastructure.external.melhor_envio_adapter import MelhorEnvioAdapter
from app.core.config import settings

router = APIRouter(tags=['quotations'])

async def get_create_quotation_use_case(
    session: AsyncSession = Depends(get_session)
) -> CreateQuotationUseCase:
    quot_repo = SQLAlchemyQuotationRepository(session)
    pricing = PricingService()
    quot_service = QuotationService(quotation_repo=quot_repo, pricing_service=pricing)
    
    melhor_envio_client = MelhorEnvioAdapter(
        api_key=settings.MELHOR_ENVIO_API_KEY,
        base_url=settings.MELHOR_ENVIO_BASE_URL,
    )
    freight_repo = SQLAlchemyFreightRepository(session)
    freight_service = FreightService(
        melhor_envio_client=melhor_envio_client,
        freight_repo=freight_repo,
        cep_origem=getattr(settings, 'MELHOR_ENVIO_CEP_ORIGEM', '01310100'),
    )
    return CreateQuotationUseCase(
        quotation_service=quot_service,
        freight_service=freight_service,
    )

async def get_quotation_service(
    session: AsyncSession = Depends(get_session)
) -> QuotationService:
    repo = SQLAlchemyQuotationRepository(session)
    pricing = PricingService()
    return QuotationService(quotation_repo=repo, pricing_service=pricing)

@router.post('/quotations', response_model=QuotationResponse, status_code=status.HTTP_201_CREATED)
async def create_quotation(
    request: CreateQuotationRequest,
    customer: Annotated[dict, Depends(get_current_customer)],
    use_case: CreateQuotationUseCase = Depends(get_create_quotation_use_case),
) -> QuotationResponse:
    """Cria uma nova cotação para o cliente autenticado."""
    return await use_case.execute(request)

@router.patch(
    '/quotations/{quotation_id}/approve',
    summary="Aprovar cotação (admin)",
    description="Aprovação restrita a administradores autenticados. Use a rota /api/admin/quotations/{id}/approve para aprovação via painel.",
)
async def approve_quotation_v1(
    quotation_id: str,
    admin: Annotated[dict, Depends(require_admin_role(AdminRole.ADMIN))],
    service: QuotationService = Depends(get_quotation_service),
):
    """Aprovar cotação — requer role ADMIN ou superior."""
    admin_id = admin["sub"]
    quotation = await service.approve_quotation(quotation_id, admin_id)
    return {'id': quotation.id, 'status': quotation.status.value.lower()}
