"""DTOs administrativos — entrada e saída dos endpoints de admin.

Cobre: quotações, pedidos, relatórios e gestão de usuários admin.

Regras:
- Senha nunca é retornada em nenhuma response.
- Roles refletem o enum de AdminRole do módulo de dependências JWT.
- Todos os campos monetários são float (reais), não centavos.
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


# ---------------------------------------------------------------------------
# Quotation DTOs
# ---------------------------------------------------------------------------


class ApproveQuotationAdminRequest(BaseModel):
    """Payload para aprovar uma cotação."""

    notes: Optional[str] = Field(
        None,
        max_length=1000,
        description="Observações opcionais sobre a aprovação.",
    )


class RejectQuotationAdminRequest(BaseModel):
    """Payload para rejeitar uma cotação."""

    reason: str = Field(
        ...,
        min_length=5,
        max_length=1000,
        description="Motivo obrigatório da rejeição.",
    )


class QuotationAdminResponse(BaseModel):
    """Representação de cotação para a visão administrativa."""

    id: str
    customer_id: str
    customer_email: str
    product_id: str
    quantity: int
    cep: str
    valor_produto: float
    valor_frete: float
    valor_total: float
    status: str
    data_cotacao: datetime
    expires_at: datetime
    data_aprovacao: Optional[datetime] = None

    model_config = {"from_attributes": True}


class QuotationAdminListResponse(BaseModel):
    """Resposta paginada de cotações para admin."""

    items: list[QuotationAdminResponse]
    total: int
    limit: int
    offset: int


# ---------------------------------------------------------------------------
# Order DTOs
# ---------------------------------------------------------------------------

_VALID_ORDER_STATUSES = Literal[
    "confirmed", "processing", "shipped", "delivered", "cancelled"
]


class UpdateOrderStatusAdminRequest(BaseModel):
    """Payload para atualizar status de um pedido."""

    status: _VALID_ORDER_STATUSES = Field(
        ...,
        description="Novo status do pedido.",
    )
    notes: Optional[str] = Field(
        None,
        max_length=1000,
        description="Observações opcionais sobre a mudança de status.",
    )


class OrderAdminResponse(BaseModel):
    """Representação de pedido para a visão administrativa."""

    id: str
    quotation_id: str
    customer_id: str
    customer_email: str
    total: float
    status: str
    data_pedido: datetime
    updated_at: datetime
    observacoes: Optional[str] = None
    payment_status: Optional[str] = None
    freight_status: Optional[str] = None

    model_config = {"from_attributes": True}


class OrderAdminListResponse(BaseModel):
    """Resposta paginada de pedidos para admin."""

    items: list[OrderAdminResponse]
    total: int
    limit: int
    offset: int


# ---------------------------------------------------------------------------
# Reports / Analytics DTOs
# ---------------------------------------------------------------------------


class DashboardReportResponse(BaseModel):
    """KPIs do painel administrativo."""

    total_quotations: int = Field(..., description="Total de cotações no período.")
    approved_quotations: int = Field(..., description="Cotações aprovadas.")
    rejected_quotations: int = Field(..., description="Cotações rejeitadas.")
    pending_quotations: int = Field(..., description="Cotações aguardando aprovação.")
    conversion_rate: float = Field(
        ...,
        description="Taxa de conversão: aprovadas / total (0.0 a 1.0).",
    )
    total_revenue: float = Field(
        ...,
        description="Receita total dos pedidos confirmados/entregues (R$).",
    )
    pending_approvals: int = Field(
        ...,
        description="Cotações PENDING aguardando ação do admin.",
    )
    shipments_in_transit: int = Field(
        ...,
        description="Pedidos com status SHIPPED (em trânsito).",
    )
    average_delivery_days: float = Field(
        ...,
        description="Média de dias entre criação do pedido e entrega.",
    )


class QuotationReportResponse(BaseModel):
    """Relatório detalhado de cotações por período."""

    total: int
    by_status: dict[str, int] = Field(
        ...,
        description="Contagem de cotações agrupadas por status.",
        examples=[{"pending": 5, "approved": 80, "rejected": 10, "expired": 5}],
    )
    average_value: float = Field(
        ...,
        description="Valor médio das cotações no período (R$).",
    )
    total_value: float = Field(
        ...,
        description="Soma dos valores totais de todas as cotações no período (R$).",
    )
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None


# ---------------------------------------------------------------------------
# Admin User DTOs
# ---------------------------------------------------------------------------

AdminRoleLiteral = Literal[
    "admin_master",
    "admin",
    "vendedor",
    "gerente_producao",
    "gerente_logistica",
]


class CreateAdminUserRequest(BaseModel):
    """Payload para criar novo usuário administrativo.

    Apenas ADMIN_MASTER pode usar este endpoint.
    """

    email: EmailStr = Field(..., description="Email de login do novo admin.")
    nome: str = Field(
        ...,
        min_length=2,
        max_length=200,
        description="Nome completo do administrador.",
    )
    role: AdminRoleLiteral = Field(
        ...,
        description="Role do novo usuário.",
    )
    password: str = Field(
        ...,
        min_length=8,
        description="Senha em texto plano — será hasheada com bcrypt antes de persistir.",
    )

    @field_validator("nome")
    @classmethod
    def validate_nome(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped:
            raise ValueError("Nome não pode ser vazio ou apenas espaços.")
        return stripped

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Senha deve ter pelo menos 8 caracteres.")
        return v


class UpdateAdminUserRoleRequest(BaseModel):
    """Payload para alterar o role de um usuário administrativo.

    Apenas ADMIN_MASTER pode usar este endpoint.
    """

    role: AdminRoleLiteral = Field(..., description="Novo role a ser atribuído.")


class AdminUserResponse(BaseModel):
    """Representação de usuário administrativo (senha nunca incluída)."""

    id: str
    nome: str
    email: str
    role: str
    ativo: bool
    ultimo_login: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
