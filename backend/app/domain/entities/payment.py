"""Entidade Payment — registro de pagamento via Stripe.

Regras de negócio:
- Um pedido tem no máximo um pagamento ativo por vez.
- stripe_id é o PaymentIntent ID (pi_xxx) gerado pelo Stripe.
- Status é atualizado via webhook do Stripe (idempotente).
- Metadados flexíveis para dados adicionais do Stripe.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from typing import Any

from app.domain.value_objects.money import Money
from app.domain.exceptions.payment_exceptions import PaymentAlreadyProcessedError


class PaymentStatus(str, Enum):
    """Status do pagamento conforme ciclo de vida do Stripe."""

    PENDING = "pending"           # PaymentIntent criado, aguardando confirmação
    PROCESSING = "processing"     # Stripe processando
    COMPLETED = "completed"       # payment_intent.succeeded
    FAILED = "failed"             # payment_intent.payment_failed
    REFUNDED = "refunded"         # Reembolso processado
    CANCELLED = "cancelled"       # PaymentIntent cancelado


# Status que representam pagamento finalizado (não mutável)
_TERMINAL_STATUSES = {PaymentStatus.COMPLETED, PaymentStatus.REFUNDED, PaymentStatus.CANCELLED}


@dataclass
class Payment:
    """Registro de pagamento Stripe vinculado a um pedido.

    Attributes:
        id: UUID único interno.
        order_id: ID do pedido associado.
        stripe_id: PaymentIntent ID (pi_xxx) do Stripe.
        valor: Valor cobrado.
        status: Status atual do pagamento.
        stripe_charge_id: Charge ID (ch_xxx) preenchido após confirmação.
        stripe_event_id: Event ID (evt_xxx) do webhook que processou — garante idempotência.
        metadata: Dados adicionais do Stripe (método de pagamento, etc.).
        created_at: Timestamp de criação (UTC).
        updated_at: Timestamp da última atualização.
    """

    order_id: str
    stripe_id: str
    valor: Money
    id: str = field(default_factory=lambda: str(uuid.uuid4()))
    status: PaymentStatus = PaymentStatus.PENDING
    stripe_charge_id: str | None = field(default=None)
    stripe_event_id: str | None = field(default=None)
    metadata: dict[str, Any] = field(default_factory=dict)
    created_at: datetime = field(default_factory=datetime.utcnow)
    updated_at: datetime = field(default_factory=datetime.utcnow)

    def __post_init__(self) -> None:
        if not self.stripe_id or not self.stripe_id.startswith("pi_"):
            raise ValueError(
                f"stripe_id inválido: '{self.stripe_id}'. "
                "Deve ser um PaymentIntent ID do Stripe (pi_xxx)."
            )

    @classmethod
    def create(
        cls,
        order_id: str,
        stripe_id: str,
        valor_cents: int,
        metadata: dict[str, Any] | None = None,
    ) -> Payment:
        """Cria registro de pagamento após criação do PaymentIntent no Stripe.

        Args:
            order_id: ID do pedido.
            stripe_id: PaymentIntent ID retornado pelo Stripe.
            valor_cents: Valor em centavos.
            metadata: Metadados opcionais.

        Returns:
            Novo pagamento com status PENDING.
        """
        return cls(
            order_id=order_id,
            stripe_id=stripe_id,
            valor=Money(valor_cents),
            metadata=metadata or {},
        )

    def mark_processing(self) -> None:
        """Stripe notificou que está processando o pagamento."""
        self._ensure_not_terminal()
        self.status = PaymentStatus.PROCESSING
        self.updated_at = datetime.utcnow()

    def mark_completed(
        self,
        metadata: dict[str, Any] | None = None,
        stripe_charge_id: str | None = None,
        stripe_event_id: str | None = None,
    ) -> None:
        """Webhook payment_intent.succeeded recebido.

        Args:
            metadata: Dados extras do Stripe a mesclar nos metadados.
            stripe_charge_id: Charge ID (ch_xxx) para rastreabilidade.
            stripe_event_id: Event ID (evt_xxx) para idempotência.
        """
        self._ensure_not_terminal()
        self.status = PaymentStatus.COMPLETED
        if metadata:
            self.metadata.update(metadata)
        if stripe_charge_id:
            self.stripe_charge_id = stripe_charge_id
        if stripe_event_id:
            self.stripe_event_id = stripe_event_id
        self.updated_at = datetime.utcnow()

    def mark_failed(
        self,
        reason: str | None = None,
        stripe_event_id: str | None = None,
    ) -> None:
        """Webhook payment_intent.payment_failed recebido.

        Args:
            reason: Mensagem de erro do Stripe.
            stripe_event_id: Event ID (evt_xxx) para idempotência.
        """
        self._ensure_not_terminal()
        self.status = PaymentStatus.FAILED
        if reason:
            self.metadata["failure_reason"] = reason
        if stripe_event_id:
            self.stripe_event_id = stripe_event_id
        self.updated_at = datetime.utcnow()

    def refund(self) -> None:
        """Marca pagamento como reembolsado."""
        if self.status != PaymentStatus.COMPLETED:
            raise ValueError(
                f"Só é possível reembolsar pagamentos COMPLETED. "
                f"Status atual: '{self.status}'."
            )
        self.status = PaymentStatus.REFUNDED
        self.updated_at = datetime.utcnow()

    def cancel(self, stripe_event_id: str | None = None) -> None:
        """Cancela pagamento pendente.

        Args:
            stripe_event_id: Event ID (evt_xxx) para idempotência.
        """
        if self.status not in (PaymentStatus.PENDING, PaymentStatus.PROCESSING):
            raise ValueError(
                f"Pagamento não pode ser cancelado. Status atual: '{self.status}'."
            )
        self.status = PaymentStatus.CANCELLED
        if stripe_event_id:
            self.stripe_event_id = stripe_event_id
        self.updated_at = datetime.utcnow()

    def _ensure_not_terminal(self) -> None:
        if self.status in _TERMINAL_STATUSES:
            raise PaymentAlreadyProcessedError(self.id)

    @property
    def is_paid(self) -> bool:
        """Retorna True se pagamento foi concluído com sucesso."""
        return self.status == PaymentStatus.COMPLETED

    def __repr__(self) -> str:
        return (
            f"Payment(id='{self.id}', "
            f"order_id='{self.order_id}', "
            f"stripe_id='{self.stripe_id}', "
            f"status='{self.status}', "
            f"valor='{self.valor}')"
        )
