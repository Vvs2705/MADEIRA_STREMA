"""Implementações concretas dos repositórios (SQLAlchemy)."""

from .customer_repository_impl import SQLAlchemyCustomerRepository
from .quotation_repository_impl import SQLAlchemyQuotationRepository
from .order_repository_impl import SQLAlchemyOrderRepository
from .payment_repository_impl import SQLAlchemyPaymentRepository
from .freight_repository_impl import SQLAlchemyFreightRepository
from .admin_user_repository_impl import SQLAlchemyAdminUserRepository

__all__ = [
    "SQLAlchemyCustomerRepository",
    "SQLAlchemyQuotationRepository",
    "SQLAlchemyOrderRepository",
    "SQLAlchemyPaymentRepository",
    "SQLAlchemyFreightRepository",
    "SQLAlchemyAdminUserRepository",
]
