"""SQLAlchemy ORM Models — mapeamento das entidades do domínio para tabelas SQL.

Convenções:
- Todas as PKs são UUID (String(36)).
- Timestamps em UTC com server_default=func.now().
- Índices explícitos nas colunas de busca frequente.
- Constraints UNIQUE e NOT NULL refletem regras do domínio.
- Enums do banco espelham os Enums do domínio.
"""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.infrastructure.database.base import Base
from app.domain.entities.quotation import QuotationStatus
from app.domain.entities.order import OrderStatus
from app.domain.entities.payment import PaymentStatus
from app.domain.entities.freight import FreightStatus
from app.domain.entities.admin_user import AdminRole


class CustomerModel(Base):
    """Tabela: customers — clientes B2B cadastrados."""

    __tablename__ = "customers"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    cpf: Mapped[str] = mapped_column(String(11), nullable=False, unique=True)
    nome: Mapped[str] = mapped_column(String(200), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    cep: Mapped[str] = mapped_column(String(8), nullable=False)
    telefone: Mapped[str] = mapped_column(String(11), nullable=False)
    ativo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    data_cadastro: Mapped[datetime] = mapped_column(
        DateTime(timezone=False),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=False),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    # Relacionamentos
    quotations: Mapped[list[QuotationModel]] = relationship(
        "QuotationModel", back_populates="customer", lazy="select"
    )
    orders: Mapped[list[OrderModel]] = relationship(
        "OrderModel", back_populates="customer", lazy="select"
    )

    __table_args__ = (
        Index("ix_customers_cpf", "cpf"),
        Index("ix_customers_email", "email"),
    )

    def __repr__(self) -> str:
        return f"<CustomerModel id='{self.id}' cpf='{self.cpf}'>"


class QuotationModel(Base):
    """Tabela: quotations — cotações de produtos com frete."""

    __tablename__ = "quotations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    customer_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("customers.id", ondelete="RESTRICT"),
        nullable=False,
    )
    product_id: Mapped[str] = mapped_column(String(36), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    cep: Mapped[str] = mapped_column(String(8), nullable=False)
    # Valores em centavos (Integer) para evitar problemas de ponto flutuante
    valor_produto_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    valor_frete_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[QuotationStatus] = mapped_column(
        SAEnum(QuotationStatus, name="quotation_status_enum"),
        nullable=False,
        default=QuotationStatus.PENDING,
    )
    data_cotacao: Mapped[datetime] = mapped_column(
        DateTime(timezone=False),
        nullable=False,
        server_default=func.now(),
    )
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=False),
        nullable=False,
    )

    # Relacionamentos
    customer: Mapped[CustomerModel] = relationship("CustomerModel", back_populates="quotations")
    order: Mapped[OrderModel | None] = relationship(
        "OrderModel", back_populates="quotation", uselist=False, lazy="select"
    )

    __table_args__ = (
        Index("ix_quotations_customer_id", "customer_id"),
        Index("ix_quotations_status", "status"),
        Index("ix_quotations_expires_at", "expires_at"),
    )

    def __repr__(self) -> str:
        return f"<QuotationModel id='{self.id}' status='{self.status}'>"


class OrderModel(Base):
    """Tabela: orders — pedidos gerados a partir de cotações aprovadas."""

    __tablename__ = "orders"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    customer_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("customers.id", ondelete="RESTRICT"),
        nullable=False,
    )
    quotation_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("quotations.id", ondelete="RESTRICT"),
        nullable=False,
        unique=True,  # Uma cotação gera no máximo um pedido
    )
    total_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[OrderStatus] = mapped_column(
        SAEnum(OrderStatus, name="order_status_enum"),
        nullable=False,
        default=OrderStatus.PENDING,
    )
    data_pedido: Mapped[datetime] = mapped_column(
        DateTime(timezone=False),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=False),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )
    observacoes: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relacionamentos
    customer: Mapped[CustomerModel] = relationship("CustomerModel", back_populates="orders")
    quotation: Mapped[QuotationModel] = relationship("QuotationModel", back_populates="order")
    payment: Mapped[PaymentModel | None] = relationship(
        "PaymentModel", back_populates="order", uselist=False, lazy="select"
    )
    freight: Mapped[FreightModel | None] = relationship(
        "FreightModel", back_populates="order", uselist=False, lazy="select"
    )

    __table_args__ = (
        Index("ix_orders_customer_id", "customer_id"),
        Index("ix_orders_status", "status"),
        Index("ix_orders_data_pedido", "data_pedido"),
    )

    def __repr__(self) -> str:
        return f"<OrderModel id='{self.id}' status='{self.status}'>"


class PaymentModel(Base):
    """Tabela: payments — registros de pagamento via Stripe."""

    __tablename__ = "payments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    order_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("orders.id", ondelete="RESTRICT"),
        nullable=False,
        unique=True,  # Um pedido tem no máximo um pagamento ativo
    )
    stripe_id: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        unique=True,  # PaymentIntent ID único (pi_xxx)
    )
    # Charge ID retornado pelo Stripe após confirmação (ch_xxx).
    # Nullable: só preenchido após payment_intent.succeeded.
    stripe_charge_id: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
        unique=True,
    )
    # Event ID do webhook que processou este pagamento (evt_xxx).
    # Unique: garante idempotência — o mesmo evento nunca é reprocessado.
    stripe_event_id: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
        unique=True,
    )
    valor_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[PaymentStatus] = mapped_column(
        SAEnum(PaymentStatus, name="payment_status_enum"),
        nullable=False,
        default=PaymentStatus.PENDING,
    )
    # metadata é palavra reservada do SQLAlchemy, usamos payment_metadata
    payment_metadata: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=False),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=False),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    # Relacionamentos
    order: Mapped[OrderModel] = relationship("OrderModel", back_populates="payment")

    __table_args__ = (
        Index("ix_payments_order_id", "order_id"),
        Index("ix_payments_stripe_id", "stripe_id"),
        Index("ix_payments_stripe_charge_id", "stripe_charge_id"),
        Index("ix_payments_stripe_event_id", "stripe_event_id"),
        Index("ix_payments_status", "status"),
    )

    def __repr__(self) -> str:
        return f"<PaymentModel id='{self.id}' stripe_id='{self.stripe_id}' status='{self.status}'>"


class FreightModel(Base):
    """Tabela: freights — fretes gerenciados via Melhor Envio."""

    __tablename__ = "freights"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    order_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("orders.id", ondelete="RESTRICT"),
        nullable=False,
        unique=True,  # Um pedido tem no máximo um frete
    )
    melhor_envio_id: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        unique=True,
    )
    valor_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[FreightStatus] = mapped_column(
        SAEnum(FreightStatus, name="freight_status_enum"),
        nullable=False,
        default=FreightStatus.QUOTED,
    )
    rastreamento: Mapped[str | None] = mapped_column(String(100), nullable=True)
    transportadora: Mapped[str | None] = mapped_column(String(100), nullable=True)
    prazo_dias: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=False),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=False),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    # Relacionamentos
    order: Mapped[OrderModel] = relationship("OrderModel", back_populates="freight")

    __table_args__ = (
        Index("ix_freights_order_id", "order_id"),
        Index("ix_freights_melhor_envio_id", "melhor_envio_id"),
        Index("ix_freights_status", "status"),
    )

    def __repr__(self) -> str:
        return f"<FreightModel id='{self.id}' status='{self.status}'>"


class AdminUserModel(Base):
    """Tabela: admin_users — usuários administrativos do sistema."""

    __tablename__ = "admin_users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    nome: Mapped[str] = mapped_column(String(200), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    role: Mapped[AdminRole] = mapped_column(
        SAEnum(AdminRole, name="admin_role_enum"),
        nullable=False,
    )
    senha_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    ativo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    ultimo_login: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=False), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=False),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=False),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    __table_args__ = (
        Index("ix_admin_users_email", "email"),
        Index("ix_admin_users_role", "role"),
    )

    def __repr__(self) -> str:
        return f"<AdminUserModel id='{self.id}' email='{self.email}' role='{self.role}'>"
