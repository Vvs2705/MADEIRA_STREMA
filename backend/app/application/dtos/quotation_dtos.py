"""DTOs de cotação — entrada e saída da camada de aplicação."""

from __future__ import annotations

import re
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator, model_validator

from app.domain.entities.quotation import Quotation, QuotationStatus


# ---------------------------------------------------------------------------
# Request DTOs
# ---------------------------------------------------------------------------


class CreateQuotationRequest(BaseModel):
    """Payload para criar nova cotação."""

    product_id: str = Field(..., min_length=1, description="ID do produto a cotar")
    quantity: int = Field(..., gt=0, description="Quantidade de unidades (deve ser > 0)")
    cep: str = Field(..., description="CEP de destino no formato XXXXX-XXX ou só dígitos")
    customer_id: str = Field(..., min_length=1, description="ID do cliente solicitante")

    @field_validator("cep")
    @classmethod
    def validate_cep(cls, v: str) -> str:
        digits = re.sub(r"\D", "", v)
        if len(digits) != 8:
            raise ValueError(f"CEP inválido: '{v}'. Informe 8 dígitos.")
        return digits

    @field_validator("product_id", "customer_id")
    @classmethod
    def validate_not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Campo não pode ser vazio ou apenas espaços.")
        return v.strip()


class ApproveQuotationRequest(BaseModel):
    """Payload para aprovar cotação (admin)."""

    admin_id: str = Field(..., min_length=1, description="ID do admin que aprova")


class RejectQuotationRequest(BaseModel):
    """Payload para rejeitar cotação (admin)."""

    admin_id: str = Field(..., min_length=1, description="ID do admin que rejeita")
    motivo: Optional[str] = Field(None, max_length=500, description="Motivo da rejeição")


# ---------------------------------------------------------------------------
# Response DTOs
# ---------------------------------------------------------------------------


class QuotationResponse(BaseModel):
    """Representação de cotação para o cliente da API."""

    id: str
    customer_id: str
    product_id: str
    quantity: int
    cep: str
    valor_produto: float
    valor_frete: float
    valor_total: float
    status: str
    data_cotacao: datetime
    expires_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_entity(cls, quotation: Quotation) -> QuotationResponse:
        """Converte entidade de domínio para DTO de resposta."""
        return cls(
            id=quotation.id,
            customer_id=quotation.customer_id,
            product_id=quotation.product_id,
            quantity=quotation.quantity,
            cep=str(quotation.cep),
            valor_produto=float(quotation.valor_produto.amount),
            valor_frete=float(quotation.valor_frete.amount),
            valor_total=float(quotation.valor_total.amount),
            status=quotation.status.value,
            data_cotacao=quotation.data_cotacao,
            expires_at=quotation.expires_at,
        )


class QuotationListResponse(BaseModel):
    """Resposta paginada de cotações."""

    items: list[QuotationResponse]
    total: int
    limit: int
    offset: int
