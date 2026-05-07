"""DTOs de pedido — entrada e saída da camada de aplicação."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from app.domain.entities.order import Order, OrderStatus


# ---------------------------------------------------------------------------
# Request DTOs
# ---------------------------------------------------------------------------


class CreateOrderRequest(BaseModel):
    """Payload para criar pedido a partir de cotação aprovada."""

    quotation_id: str = Field(..., min_length=1, description="ID da cotação APPROVED")
    customer_id: str = Field(..., min_length=1, description="ID do cliente")
    observacoes: Optional[str] = Field(
        None, max_length=1000, description="Observações adicionais"
    )


class UpdateOrderStatusRequest(BaseModel):
    """Payload para atualizar status do pedido (admin/gerente)."""

    status: str = Field(
        ...,
        description="Novo status: confirmed | processing | shipped | delivered | cancelled",
    )
    admin_id: str = Field(..., min_length=1, description="ID do admin executando a ação")

    def get_status_enum(self) -> OrderStatus:
        try:
            return OrderStatus(self.status.lower())
        except ValueError:
            valid = [s.value for s in OrderStatus]
            raise ValueError(
                f"Status inválido: '{self.status}'. Valores aceitos: {valid}"
            )


# ---------------------------------------------------------------------------
# Response DTOs
# ---------------------------------------------------------------------------


class OrderResponse(BaseModel):
    """Representação de pedido para o cliente da API."""

    id: str
    customer_id: str
    quotation_id: str
    total: float
    status: str
    data_pedido: datetime
    updated_at: datetime
    observacoes: Optional[str]

    model_config = {"from_attributes": True}

    @classmethod
    def from_entity(cls, order: Order) -> OrderResponse:
        """Converte entidade de domínio para DTO de resposta."""
        return cls(
            id=order.id,
            customer_id=order.customer_id,
            quotation_id=order.quotation_id,
            total=float(order.total.amount),
            status=order.status.value,
            data_pedido=order.data_pedido,
            updated_at=order.updated_at,
            observacoes=order.observacoes,
        )


class OrderListResponse(BaseModel):
    """Resposta paginada de pedidos."""

    items: list[OrderResponse]
    total: int
    limit: int
    offset: int
