"""DTOs de frete — entrada e saída da camada de aplicação."""

from __future__ import annotations

import re
from typing import Optional

from pydantic import BaseModel, Field, field_validator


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
