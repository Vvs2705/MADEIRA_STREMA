"""Entidade Freight — frete calculado via Melhor Envio.

Regras de negócio:
- melhor_envio_id é o ID do envio na plataforma Melhor Envio.
- rastreamento pode ser null até o envio ser efetivado.
- Status: QUOTED → PURCHASED → POSTED → IN_TRANSIT → DELIVERED | RETURNED.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum

from app.domain.value_objects.money import Money


class FreightStatus(str, Enum):
    """Ciclo de vida do frete."""

    QUOTED = "quoted"           # Cotado, aguardando compra do frete
    PURCHASED = "purchased"     # Etiqueta comprada no Melhor Envio
    POSTED = "posted"           # Enviado na transportadora
    IN_TRANSIT = "in_transit"   # Em trânsito
    DELIVERED = "delivered"     # Entregue ao destinatário
    RETURNED = "returned"       # Devolvido ao remetente


@dataclass
class Freight:
    """Frete vinculado a um pedido, gerenciado via Melhor Envio.

    Attributes:
        id: UUID único interno.
        order_id: ID do pedido associado.
        melhor_envio_id: ID do envio na API do Melhor Envio.
        valor: Custo do frete.
        status: Status atual do envio.
        rastreamento: Código de rastreamento da transportadora.
        transportadora: Nome da transportadora (ex: 'Correios', 'Jadlog').
        prazo_dias: Prazo estimado de entrega em dias úteis.
        created_at: Timestamp de criação (UTC).
        updated_at: Timestamp da última atualização.
    """

    order_id: str
    melhor_envio_id: str
    valor: Money
    id: str = field(default_factory=lambda: str(uuid.uuid4()))
    status: FreightStatus = FreightStatus.QUOTED
    rastreamento: str | None = None
    transportadora: str | None = None
    prazo_dias: int | None = None
    created_at: datetime = field(default_factory=datetime.utcnow)
    updated_at: datetime = field(default_factory=datetime.utcnow)

    @classmethod
    def create(
        cls,
        order_id: str,
        melhor_envio_id: str,
        valor_cents: int,
        transportadora: str | None = None,
        prazo_dias: int | None = None,
    ) -> Freight:
        """Registra frete cotado para um pedido.

        Args:
            order_id: ID do pedido.
            melhor_envio_id: ID retornado pelo Melhor Envio.
            valor_cents: Custo do frete em centavos.
            transportadora: Nome da transportadora.
            prazo_dias: Prazo em dias úteis.

        Returns:
            Novo frete com status QUOTED.
        """
        return cls(
            order_id=order_id,
            melhor_envio_id=melhor_envio_id,
            valor=Money(valor_cents),
            transportadora=transportadora,
            prazo_dias=prazo_dias,
        )

    def purchase(self) -> None:
        """Etiqueta comprada — frete confirmado."""
        if self.status != FreightStatus.QUOTED:
            raise ValueError(
                f"Frete só pode ser comprado quando QUOTED. Status atual: '{self.status}'."
            )
        self.status = FreightStatus.PURCHASED
        self.updated_at = datetime.utcnow()

    def post(self, rastreamento: str) -> None:
        """Pedido postado na transportadora com código de rastreamento."""
        if self.status != FreightStatus.PURCHASED:
            raise ValueError(
                f"Frete deve estar PURCHASED para ser postado. Status atual: '{self.status}'."
            )
        if not rastreamento or not rastreamento.strip():
            raise ValueError("Código de rastreamento não pode ser vazio.")
        self.rastreamento = rastreamento.strip()
        self.status = FreightStatus.POSTED
        self.updated_at = datetime.utcnow()

    def mark_in_transit(self) -> None:
        """Atualização de rastreamento: em trânsito."""
        if self.status != FreightStatus.POSTED:
            raise ValueError(
                f"Frete deve estar POSTED para ser marcado IN_TRANSIT. Status atual: '{self.status}'."
            )
        self.status = FreightStatus.IN_TRANSIT
        self.updated_at = datetime.utcnow()

    def mark_delivered(self) -> None:
        """Entregue ao destinatário."""
        if self.status != FreightStatus.IN_TRANSIT:
            raise ValueError(
                f"Frete deve estar IN_TRANSIT para ser entregue. Status atual: '{self.status}'."
            )
        self.status = FreightStatus.DELIVERED
        self.updated_at = datetime.utcnow()

    def mark_returned(self) -> None:
        """Devolvido ao remetente."""
        self.status = FreightStatus.RETURNED
        self.updated_at = datetime.utcnow()

    def __repr__(self) -> str:
        return (
            f"Freight(id='{self.id}', "
            f"order_id='{self.order_id}', "
            f"status='{self.status}', "
            f"valor='{self.valor}', "
            f"rastreamento='{self.rastreamento}')"
        )
