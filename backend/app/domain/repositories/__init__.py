"""Interfaces (contratos) de repositório — camada de domínio.

Seguem o princípio de Inversão de Dependência: o domínio define a interface,
a infraestrutura provê a implementação concreta.
"""

from .customer_repository import CustomerRepository
from .quotation_repository import QuotationRepository
from .order_repository import OrderRepository
from .payment_repository import PaymentRepository
from .freight_repository import FreightRepository
from .admin_user_repository import AdminUserRepository

__all__ = [
    "CustomerRepository",
    "QuotationRepository",
    "OrderRepository",
    "PaymentRepository",
    "FreightRepository",
    "AdminUserRepository",
]
