"""DTOs de pagamento — entrada e saída da camada de aplicação."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field

from app.domain.entities.payment import Payment


# ---------------------------------------------------------------------------
# Request DTOs
# ---------------------------------------------------------------------------


class CreatePaymentIntentRequest(BaseModel):
    """Payload para criar PaymentIntent no Stripe."""

    order_id: str = Field(..., min_length=1, description="ID do pedido a pagar")


class ConfirmPaymentRequest(BaseModel):
    """Payload para confirmar pagamento após webhook do Stripe."""

    stripe_payment_intent_id: str = Field(
        ...,
        min_length=1,
        description="PaymentIntent ID do Stripe (pi_xxx)",
    )


# ---------------------------------------------------------------------------
# Response DTOs
# ---------------------------------------------------------------------------


class PaymentIntentResponse(BaseModel):
    """Resposta com client_secret para o frontend montar o formulário Stripe."""

    payment_id: str
    stripe_payment_intent_id: str
    client_secret: str
    valor: float
    currency: str


class PaymentResponse(BaseModel):
    """Representação de pagamento para o cliente da API."""

    id: str
    order_id: str
    stripe_id: str
    valor: float
    status: str
    metadata: dict[str, Any]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_entity(cls, payment: Payment) -> PaymentResponse:
        """Converte entidade de domínio para DTO de resposta."""
        return cls(
            id=payment.id,
            order_id=payment.order_id,
            stripe_id=payment.stripe_id,
            valor=float(payment.valor.amount),
            status=payment.status.value,
            metadata=payment.metadata,
            created_at=payment.created_at,
            updated_at=payment.updated_at,
        )
