"""Endpoints de frete — cálculo via Melhor Envio e seleção para pedido.

Rotas:
    POST /api/v1/freight/calculate          — calcular opções (autenticado: customer)
    POST /api/v1/orders/{order_id}/shipping — selecionar opção para pedido (autenticado: customer)
"""

import logging
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.application.dtos.freight_dtos import (
    CalculateFreightRequest,
    FreightCalculationResponse,
    FreightResponse,
    SelectShippingRequest,
    ShippingOptionResponse,
)
from app.application.services.freight_service import FreightService, ShippingOption
from app.core.config import settings
from app.infrastructure.auth.dependencies import get_current_customer
from app.infrastructure.database.session import get_session
from app.infrastructure.external.melhor_envio_adapter import MelhorEnvioAdapter
from app.infrastructure.repositories.freight_repository_impl import (
    SQLAlchemyFreightRepository,
)

logger = logging.getLogger(__name__)

router = APIRouter(tags=["freight"])


# ---------------------------------------------------------------------------
# Dependency factory
# ---------------------------------------------------------------------------


async def get_freight_service(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> FreightService:
    """Constrói FreightService com dependências concretas.

    Em testes, este provider é substituído via app.dependency_overrides.
    """
    client = MelhorEnvioAdapter(
        api_key=settings.MELHOR_ENVIO_API_KEY,
        base_url=settings.MELHOR_ENVIO_BASE_URL,
    )
    repo = SQLAlchemyFreightRepository(session)
    return FreightService(
        melhor_envio_client=client,
        freight_repo=repo,
        cep_origem=settings.MELHOR_ENVIO_CEP_ORIGEM
        if hasattr(settings, "MELHOR_ENVIO_CEP_ORIGEM")
        else "01310100",
    )


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _shipping_option_to_response(opt: ShippingOption) -> ShippingOptionResponse:
    return ShippingOptionResponse(
        carrier_name=opt.carrier_name,
        service_name=opt.service_name,
        price=float(opt.price.amount),
        delivery_days=opt.delivery_days,
        melhor_envio_service_id=opt.melhor_envio_service_id,
    )


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@router.post(
    "/freight/calculate",
    response_model=FreightCalculationResponse,
    summary="Calcular opções de frete",
    description=(
        "Retorna opções de envio disponíveis via Melhor Envio para o CEP e peso "
        "informados. Resultados são cacheados por 1 hora."
    ),
)
async def calculate_freight(
    request: CalculateFreightRequest,
    customer: Annotated[dict, Depends(get_current_customer)],
    service: Annotated[FreightService, Depends(get_freight_service)],
) -> FreightCalculationResponse:
    """Calcula opções de frete para o CEP de destino e peso da carga."""
    logger.info(
        "calculate_freight_request",
        extra={
            "customer_id": customer["sub"],
            "cep_prefix": request.cep[:5],
            "weight_kg": request.weight_kg,
        },
    )

    options = await service.get_shipping_options(
        cep_destino=request.cep,
        weight_kg=request.weight_kg,
    )

    option_responses = [_shipping_option_to_response(o) for o in options]

    return FreightCalculationResponse(
        cep_destino=request.cep,
        weight_kg=request.weight_kg,
        options=option_responses,
    )


@router.post(
    "/orders/{order_id}/shipping",
    response_model=FreightResponse,
    status_code=201,
    summary="Selecionar opção de frete para pedido",
    description=(
        "Registra a opção de frete escolhida pelo cliente para um pedido existente. "
        "Cria um registro Freight com status QUOTED vinculado ao pedido."
    ),
)
async def select_shipping(
    order_id: str,
    request: SelectShippingRequest,
    customer: Annotated[dict, Depends(get_current_customer)],
    service: Annotated[FreightService, Depends(get_freight_service)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> FreightResponse:
    """Persiste a seleção de frete para um pedido."""
    from app.domain.value_objects.money import Money
    from app.infrastructure.repositories.order_repository_impl import SQLAlchemyOrderRepository
    from app.infrastructure.repositories.payment_repository_impl import SQLAlchemyPaymentRepository
    from app.domain.entities.payment import PaymentStatus
    from fastapi import HTTPException

    # 1. Validar existência do pedido e propriedade (IDOR check)
    order_repo = SQLAlchemyOrderRepository(session)
    order = await order_repo.find_by_id(order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Pedido não encontrado.")

    if order.customer_id != customer["sub"]:
        raise HTTPException(status_code=403, detail="Acesso negado.")

    # 2. Impedir seleção de frete se o pagamento já falhou
    payment_repo = SQLAlchemyPaymentRepository(session)
    payment = await payment_repo.find_by_order_id(order_id)
    if payment is not None and payment.status == PaymentStatus.FAILED:
        raise HTTPException(status_code=409, detail="Não é possível selecionar frete após falha no pagamento.")

    logger.info(
        "select_shipping_request",
        extra={
            "customer_id": customer["sub"],
            "order_id": order_id,
            "melhor_envio_service_id": request.melhor_envio_service_id,
        },
    )

    shipping_option = ShippingOption(
        carrier_name=request.carrier_name,
        service_name=request.service_name,
        price=Money.from_float(request.price),
        delivery_days=request.delivery_days,
        melhor_envio_service_id=request.melhor_envio_service_id,
    )

    freight = await service.select_shipping(
        order_id=order_id,
        shipping_option=shipping_option,
    )

    return FreightResponse.from_entity(freight)
