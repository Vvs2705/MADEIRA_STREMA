"""DTOs de frete — entrada e saída da camada de aplicação."""

from __future__ import annotations

import re
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from app.domain.entities.freight import Freight, FreightStatus


# ---------------------------------------------------------------------------
# Request DTOs
# ---------------------------------------------------------------------------


class CalculateFreightRequest(BaseModel):
    """Payload para calcular frete."""

    cep: str = Field(..., description="CEP de destino")
    weight_kg: float = Field(
        ..., gt=0, le=30000, description="Peso total em kg (máx 30 toneladas)"
    )
    quantity: int = Field(..., gt=0, description="Quantidade de unidades")

    @field_validator("cep")
    @classmethod
    def validate_cep(cls, v: str) -> str:
        digits = re.sub(r"\D", "", v)
        if len(digits) != 8:
            raise ValueError(f"CEP inválido: '{v}'. Informe 8 dígitos.")
        return digits


class SelectShippingRequest(BaseModel):
    """Payload para selecionar opção de frete para um pedido."""

    melhor_envio_service_id: str = Field(
        ...,
        description="ID do serviço retornado pelo cálculo de frete",
    )
    carrier_name: str = Field(..., description="Nome da transportadora")
    service_name: str = Field(..., description="Nome do serviço (ex: SEDEX, PAC)")
    price: float = Field(..., gt=0, description="Valor do frete em reais")
    delivery_days: int = Field(..., gt=0, description="Prazo de entrega em dias")

    @field_validator("price")
    @classmethod
    def validate_price(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Valor do frete deve ser positivo.")
        return round(v, 2)


# ---------------------------------------------------------------------------
# Response DTOs
# ---------------------------------------------------------------------------


class ShippingOptionResponse(BaseModel):
    """Opção de entrega retornada pelo Melhor Envio."""

    carrier_name: str
    service_name: str
    price: float
    delivery_days: int
    melhor_envio_service_id: str


class FreightCalculationResponse(BaseModel):
    """Resultado do cálculo de frete com múltiplas opções."""

    cep_destino: str
    weight_kg: float
    options: list[ShippingOptionResponse]
    cheapest: Optional[ShippingOptionResponse] = None
    fastest: Optional[ShippingOptionResponse] = None

    def model_post_init(self, __context: object) -> None:
        if self.options:
            self.cheapest = min(self.options, key=lambda o: o.price)
            self.fastest = min(self.options, key=lambda o: o.delivery_days)


class FreightResponse(BaseModel):
    """Frete persistido vinculado a um pedido."""

    id: str
    order_id: str
    melhor_envio_id: str
    valor: float
    status: FreightStatus
    transportadora: Optional[str] = None
    prazo_dias: Optional[int] = None
    rastreamento: Optional[str] = None

    @classmethod
    def from_entity(cls, freight: Freight) -> "FreightResponse":
        return cls(
            id=freight.id,
            order_id=freight.order_id,
            melhor_envio_id=freight.melhor_envio_id,
            valor=float(freight.valor.amount),
            status=freight.status,
            transportadora=freight.transportadora,
            prazo_dias=freight.prazo_dias,
            rastreamento=freight.rastreamento,
        )
