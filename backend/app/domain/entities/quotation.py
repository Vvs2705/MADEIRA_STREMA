"""Entidade Quotation — cotação de produto com frete.

Regras de negócio:
- Cotação expira em 24h após criação.
- Status: PENDING → APPROVED | REJECTED | EXPIRED.
- Apenas cotações APPROVED podem gerar pedido (Order).
- valor_total = valor_produto + valor_frete.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from enum import Enum

from app.domain.value_objects.money import Money
from app.domain.value_objects.cep import CEP
from app.domain.exceptions.quotation_exceptions import QuotationExpiredError


QUOTATION_TTL_HOURS = 24


class QuotationStatus(str, Enum):
    """Ciclo de vida de uma cotação."""

    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    EXPIRED = "expired"


@dataclass
class Quotation:
    """Cotação de produto com cálculo de frete para um CEP específico.

    Attributes:
        id: UUID único.
        customer_id: ID do cliente que solicitou.
        product_id: ID do produto cotado.
        quantity: Quantidade de unidades solicitadas.
        cep: CEP de destino para cálculo do frete.
        valor_produto: Valor unitário × quantidade.
        valor_frete: Valor do frete calculado via Melhor Envio.
        valor_total: valor_produto + valor_frete.
        status: Estado atual da cotação.
        data_cotacao: Timestamp de criação (UTC).
        expires_at: Prazo de validade (data_cotacao + 24h).
    """

    customer_id: str
    product_id: str
    quantity: int
    cep: CEP
    valor_produto: Money
    valor_frete: Money
    id: str = field(default_factory=lambda: str(uuid.uuid4()))
    status: QuotationStatus = QuotationStatus.PENDING
    data_cotacao: datetime = field(default_factory=datetime.utcnow)
    expires_at: datetime = field(init=False)

    def __post_init__(self) -> None:
        if self.quantity <= 0:
            raise ValueError(f"Quantidade deve ser positiva. Recebeu: {self.quantity}.")
        self.expires_at = self.data_cotacao + timedelta(hours=QUOTATION_TTL_HOURS)

    @classmethod
    def create(
        cls,
        customer_id: str,
        product_id: str,
        quantity: int,
        cep: str,
        valor_produto_cents: int,
        valor_frete_cents: int,
    ) -> Quotation:
        """Factory method para criar nova cotação.

        Args:
            customer_id: ID do cliente.
            product_id: ID do produto.
            quantity: Quantidade solicitada.
            cep: CEP de destino.
            valor_produto_cents: Valor do produto em centavos.
            valor_frete_cents: Valor do frete em centavos.

        Returns:
            Nova cotação com status PENDING.
        """
        return cls(
            customer_id=customer_id,
            product_id=product_id,
            quantity=quantity,
            cep=CEP(cep),
            valor_produto=Money(valor_produto_cents),
            valor_frete=Money(valor_frete_cents),
        )

    @property
    def valor_total(self) -> Money:
        """Soma de valor_produto + valor_frete."""
        return self.valor_produto.add(self.valor_frete)

    @property
    def is_expired(self) -> bool:
        """Verifica se a cotação passou do prazo de validade."""
        return datetime.utcnow() > self.expires_at

    def approve(self) -> None:
        """Aprova a cotação (admin action)."""
        self._check_not_expired()
        if self.status != QuotationStatus.PENDING:
            raise ValueError(
                f"Cotação não pode ser aprovada. Status atual: '{self.status}'."
            )
        self.status = QuotationStatus.APPROVED

    def reject(self) -> None:
        """Rejeita a cotação."""
        self._check_not_expired()
        if self.status != QuotationStatus.PENDING:
            raise ValueError(
                f"Cotação não pode ser rejeitada. Status atual: '{self.status}'."
            )
        self.status = QuotationStatus.REJECTED

    def expire(self) -> None:
        """Marca a cotação como expirada (job schedulado)."""
        if self.status == QuotationStatus.PENDING:
            self.status = QuotationStatus.EXPIRED

    def _check_not_expired(self) -> None:
        if self.is_expired:
            self.status = QuotationStatus.EXPIRED
            raise QuotationExpiredError(self.id)

    def __repr__(self) -> str:
        return (
            f"Quotation(id='{self.id}', "
            f"customer_id='{self.customer_id}', "
            f"status='{self.status}', "
            f"total='{self.valor_total}')"
        )
