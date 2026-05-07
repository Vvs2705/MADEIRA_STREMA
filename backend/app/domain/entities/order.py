"""Entidade Order — pedido gerado a partir de cotação aprovada.

Regras de negócio:
- Order só pode ser criado a partir de Quotation com status APPROVED.
- Transições de status permitidas:
    PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED
    PENDING → CANCELLED
    CONFIRMED → CANCELLED (antes do pagamento confirmado)
- Cancelamento após PROCESSING requer avaliação manual (não implementado no domain).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum

from app.domain.value_objects.money import Money
from app.domain.exceptions.order_exceptions import (
    OrderCannotBeCancelledError,
    InvalidOrderStatusTransitionError,
)

# Grafo de transições permitidas
_ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "pending":     {"confirmed", "cancelled"},
    "confirmed":   {"processing", "cancelled"},
    "processing":  {"shipped"},
    "shipped":     {"delivered"},
    "delivered":   set(),
    "cancelled":   set(),
}


class OrderStatus(str, Enum):
    """Ciclo de vida de um pedido."""

    PENDING = "pending"
    CONFIRMED = "confirmed"
    PROCESSING = "processing"
    SHIPPED = "shipped"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"


@dataclass
class Order:
    """Pedido B2B vinculado a uma cotação aprovada.

    Attributes:
        id: UUID único.
        customer_id: ID do cliente.
        quotation_id: ID da cotação aprovada que originou o pedido.
        total: Valor total do pedido (herdado da cotação).
        status: Estado atual do pedido.
        data_pedido: Timestamp de criação (UTC).
        updated_at: Timestamp da última atualização.
        observacoes: Observações adicionais do cliente.
    """

    customer_id: str
    quotation_id: str
    total: Money
    id: str = field(default_factory=lambda: str(uuid.uuid4()))
    status: OrderStatus = OrderStatus.PENDING
    data_pedido: datetime = field(default_factory=datetime.utcnow)
    updated_at: datetime = field(default_factory=datetime.utcnow)
    observacoes: str | None = None

    @classmethod
    def create_from_quotation(
        cls,
        customer_id: str,
        quotation_id: str,
        total_cents: int,
        observacoes: str | None = None,
    ) -> Order:
        """Cria pedido a partir de cotação aprovada.

        Args:
            customer_id: ID do cliente.
            quotation_id: ID da cotação APPROVED.
            total_cents: Valor total em centavos.
            observacoes: Texto livre opcional.

        Returns:
            Novo pedido com status PENDING.
        """
        return cls(
            customer_id=customer_id,
            quotation_id=quotation_id,
            total=Money(total_cents),
            observacoes=observacoes,
        )

    def _transition_to(self, new_status: OrderStatus) -> None:
        """Valida e executa transição de status."""
        allowed = _ALLOWED_TRANSITIONS.get(self.status.value, set())
        if new_status.value not in allowed:
            raise InvalidOrderStatusTransitionError(self.status.value, new_status.value)
        self.status = new_status
        self.updated_at = datetime.utcnow()

    def confirm(self) -> None:
        """Confirma o pedido após pagamento iniciado."""
        self._transition_to(OrderStatus.CONFIRMED)

    def start_processing(self) -> None:
        """Inicia processamento/separação do pedido."""
        self._transition_to(OrderStatus.PROCESSING)

    def ship(self) -> None:
        """Marca pedido como enviado."""
        self._transition_to(OrderStatus.SHIPPED)

    def deliver(self) -> None:
        """Marca pedido como entregue."""
        self._transition_to(OrderStatus.DELIVERED)

    def cancel(self) -> None:
        """Cancela o pedido, se permitido."""
        cancellable = {"pending", "confirmed"}
        if self.status.value not in cancellable:
            raise OrderCannotBeCancelledError(self.id, self.status.value)
        self._transition_to(OrderStatus.CANCELLED)

    @property
    def is_active(self) -> bool:
        """Retorna True se o pedido ainda está em andamento."""
        return self.status not in (OrderStatus.DELIVERED, OrderStatus.CANCELLED)

    def __repr__(self) -> str:
        return (
            f"Order(id='{self.id}', "
            f"customer_id='{self.customer_id}', "
            f"status='{self.status}', "
            f"total='{self.total}')"
        )
