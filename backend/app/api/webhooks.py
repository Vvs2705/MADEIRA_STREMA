"""Webhook handlers — endpoints que recebem notificações de serviços externos.

Rota pública (sem autenticação JWT): a segurança é garantida pela validação
HMAC da assinatura do header 'Stripe-Signature'. Nunca autenticar via JWT
porque o Stripe não envia tokens de usuário.

IMPORTANTE: o body da requisição deve ser lido como bytes RAW antes de
qualquer parsing — o Stripe valida a assinatura sobre o payload original.
"""

import logging

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.application.services.stripe_service import StripeService
from app.infrastructure.database.session import get_session
from app.infrastructure.external.stripe_adapter import StripeAdapter
from app.infrastructure.repositories.payment_repository_impl import (
    SQLAlchemyPaymentRepository,
)
from app.infrastructure.repositories.order_repository_impl import (
    SQLAlchemyOrderRepository,
)

logger = logging.getLogger(__name__)

router = APIRouter(tags=["webhooks"])


# ---------------------------------------------------------------------------
# Dependency: StripeService
# ---------------------------------------------------------------------------


async def get_stripe_service(
    session: AsyncSession = Depends(get_session),
) -> StripeService:
    """Monta o StripeService com repositórios e adapter concreto."""
    return StripeService(
        payment_repo=SQLAlchemyPaymentRepository(session),
        order_repo=SQLAlchemyOrderRepository(session),
        stripe_client=StripeAdapter(),
    )


# ---------------------------------------------------------------------------
# Endpoint
# ---------------------------------------------------------------------------


@router.post(
    "/webhooks/stripe",
    status_code=status.HTTP_200_OK,
    summary="Stripe Webhook",
    description=(
        "Recebe eventos do Stripe. "
        "Valida assinatura HMAC via 'Stripe-Signature'. "
        "Idempotente: eventos duplicados são descartados silenciosamente."
    ),
)
async def stripe_webhook(
    request: Request,
    stripe_signature: str = Header(..., alias="stripe-signature"),
    service: StripeService = Depends(get_stripe_service),
) -> dict:
    """Processa eventos do Stripe de forma segura e idempotente.

    Fluxo:
        1. Lê o body raw (necessário para validação HMAC).
        2. Valida a assinatura com o STRIPE_WEBHOOK_SECRET.
        3. Verifica idempotência pelo event_id.
        4. Despacha para o handler do tipo de evento.

    Returns:
        {"success": True} em qualquer caso de sucesso (incluindo eventos ignorados).
        O Stripe interpreta qualquer 2xx como entrega bem-sucedida.

    Raises:
        HTTP 400: Assinatura inválida (não é do Stripe ou payload alterado).
        HTTP 500: Erro interno inesperado (Stripe fará retry automático).
    """
    payload = await request.body()

    if not payload:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payload vazio.",
        )

    try:
        processed = await service.handle_webhook(
            payload=payload,
            signature=stripe_signature,
        )
    except ValueError as exc:
        # Assinatura HMAC inválida — rejeita com 400 (sem retry do Stripe)
        logger.warning(
            "stripe_webhook.invalid_signature",
            extra={"error": str(exc)},
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )
    except Exception as exc:
        # Erro interno — retorna 500 para o Stripe fazer retry
        logger.exception(
            "stripe_webhook.internal_error",
            extra={"error": str(exc)},
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao processar webhook.",
        )

    return {"success": True, "processed": processed}
