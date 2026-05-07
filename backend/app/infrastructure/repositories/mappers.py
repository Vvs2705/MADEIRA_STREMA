"""Mappers: conversão bidirecional entre entidades de domínio e ORM models.

Mantém o domínio puro (sem acoplamento ao SQLAlchemy) enquanto a infraestrutura
cuida do mapeamento de persistência.
"""

from app.domain.entities.customer import Customer
from app.domain.entities.quotation import Quotation, QuotationStatus
from app.domain.entities.order import Order, OrderStatus
from app.domain.entities.payment import Payment, PaymentStatus
from app.domain.entities.freight import Freight, FreightStatus
from app.domain.entities.admin_user import AdminUser, AdminRole
from app.domain.value_objects.cpf import CPF
from app.domain.value_objects.cep import CEP
from app.domain.value_objects.email import Email
from app.domain.value_objects.money import Money
from app.infrastructure.database.models import (
    CustomerModel,
    QuotationModel,
    OrderModel,
    PaymentModel,
    FreightModel,
    AdminUserModel,
)


# --- Customer ---

def customer_to_model(customer: Customer) -> CustomerModel:
    """Converte entidade Customer para ORM model."""
    return CustomerModel(
        id=customer.id,
        cpf=customer.cpf.value,
        nome=customer.nome,
        email=customer.email.value,
        cep=customer.cep.value,
        telefone=customer.telefone,
        ativo=customer.ativo,
        data_cadastro=customer.data_cadastro,
        updated_at=customer.updated_at,
    )


def customer_from_model(model: CustomerModel) -> Customer:
    """Converte ORM model para entidade Customer."""
    return Customer(
        id=model.id,
        cpf=CPF(model.cpf),
        nome=model.nome,
        email=Email(model.email),
        cep=CEP(model.cep),
        telefone=model.telefone,
        ativo=model.ativo,
        data_cadastro=model.data_cadastro,
        updated_at=model.updated_at,
    )


# --- Quotation ---

def quotation_to_model(quotation: Quotation) -> QuotationModel:
    """Converte entidade Quotation para ORM model."""
    return QuotationModel(
        id=quotation.id,
        customer_id=quotation.customer_id,
        product_id=quotation.product_id,
        quantity=quotation.quantity,
        cep=quotation.cep.value,
        valor_produto_cents=quotation.valor_produto.amount_cents,
        valor_frete_cents=quotation.valor_frete.amount_cents,
        status=quotation.status,
        data_cotacao=quotation.data_cotacao,
        expires_at=quotation.expires_at,
    )


def quotation_from_model(model: QuotationModel) -> Quotation:
    """Converte ORM model para entidade Quotation."""
    q = Quotation(
        id=model.id,
        customer_id=model.customer_id,
        product_id=model.product_id,
        quantity=model.quantity,
        cep=CEP(model.cep),
        valor_produto=Money(model.valor_produto_cents),
        valor_frete=Money(model.valor_frete_cents),
        status=QuotationStatus(model.status),
        data_cotacao=model.data_cotacao,
    )
    # Restaura expires_at do banco (não recalcula)
    q.expires_at = model.expires_at
    return q


# --- Order ---

def order_to_model(order: Order) -> OrderModel:
    """Converte entidade Order para ORM model."""
    return OrderModel(
        id=order.id,
        customer_id=order.customer_id,
        quotation_id=order.quotation_id,
        total_cents=order.total.amount_cents,
        status=order.status,
        data_pedido=order.data_pedido,
        updated_at=order.updated_at,
        observacoes=order.observacoes,
    )


def order_from_model(model: OrderModel) -> Order:
    """Converte ORM model para entidade Order."""
    return Order(
        id=model.id,
        customer_id=model.customer_id,
        quotation_id=model.quotation_id,
        total=Money(model.total_cents),
        status=OrderStatus(model.status),
        data_pedido=model.data_pedido,
        updated_at=model.updated_at,
        observacoes=model.observacoes,
    )


# --- Payment ---

def payment_to_model(payment: Payment) -> PaymentModel:
    """Converte entidade Payment para ORM model."""
    return PaymentModel(
        id=payment.id,
        order_id=payment.order_id,
        stripe_id=payment.stripe_id,
        stripe_charge_id=payment.stripe_charge_id,
        stripe_event_id=payment.stripe_event_id,
        valor_cents=payment.valor.amount_cents,
        status=payment.status,
        payment_metadata=payment.metadata,
        created_at=payment.created_at,
        updated_at=payment.updated_at,
    )


def payment_from_model(model: PaymentModel) -> Payment:
    """Converte ORM model para entidade Payment."""
    return Payment(
        id=model.id,
        order_id=model.order_id,
        stripe_id=model.stripe_id,
        stripe_charge_id=model.stripe_charge_id,
        stripe_event_id=model.stripe_event_id,
        valor=Money(model.valor_cents),
        status=PaymentStatus(model.status),
        metadata=model.payment_metadata or {},
        created_at=model.created_at,
        updated_at=model.updated_at,
    )


# --- Freight ---

def freight_to_model(freight: Freight) -> FreightModel:
    """Converte entidade Freight para ORM model."""
    return FreightModel(
        id=freight.id,
        order_id=freight.order_id,
        melhor_envio_id=freight.melhor_envio_id,
        valor_cents=freight.valor.amount_cents,
        status=freight.status,
        rastreamento=freight.rastreamento,
        transportadora=freight.transportadora,
        prazo_dias=freight.prazo_dias,
        created_at=freight.created_at,
        updated_at=freight.updated_at,
    )


def freight_from_model(model: FreightModel) -> Freight:
    """Converte ORM model para entidade Freight."""
    return Freight(
        id=model.id,
        order_id=model.order_id,
        melhor_envio_id=model.melhor_envio_id,
        valor=Money(model.valor_cents),
        status=FreightStatus(model.status),
        rastreamento=model.rastreamento,
        transportadora=model.transportadora,
        prazo_dias=model.prazo_dias,
        created_at=model.created_at,
        updated_at=model.updated_at,
    )


# --- AdminUser ---

def admin_to_model(admin: AdminUser) -> AdminUserModel:
    """Converte entidade AdminUser para ORM model."""
    return AdminUserModel(
        id=admin.id,
        nome=admin.nome,
        email=admin.email.value,
        role=admin.role,
        senha_hash=admin.senha_hash,
        ativo=admin.ativo,
        ultimo_login=admin.ultimo_login,
        created_at=admin.created_at,
        updated_at=admin.updated_at,
    )


def admin_from_model(model: AdminUserModel) -> AdminUser:
    """Converte ORM model para entidade AdminUser."""
    return AdminUser(
        id=model.id,
        nome=model.nome,
        email=Email(model.email),
        role=AdminRole(model.role),
        senha_hash=model.senha_hash,
        ativo=model.ativo,
        ultimo_login=model.ultimo_login,
        created_at=model.created_at,
        updated_at=model.updated_at,
    )
