"""Domain exceptions — erros de negócio, sem acoplamento HTTP."""

from .customer_exceptions import (
    CustomerAlreadyExistsError,
    CustomerNotFoundError,
    InvalidCPFError,
)
from .order_exceptions import (
    OrderNotFoundError,
    OrderCannotBeCancelledError,
    InvalidOrderStatusTransitionError,
)
from .payment_exceptions import (
    PaymentNotFoundError,
    PaymentAlreadyProcessedError,
)
from .quotation_exceptions import (
    QuotationNotFoundError,
    QuotationExpiredError,
)
from .freight_exceptions import (
    FreightNotFoundError,
    FreightCalculationError,
)

__all__ = [
    "CustomerAlreadyExistsError",
    "CustomerNotFoundError",
    "InvalidCPFError",
    "OrderNotFoundError",
    "OrderCannotBeCancelledError",
    "InvalidOrderStatusTransitionError",
    "PaymentNotFoundError",
    "PaymentAlreadyProcessedError",
    "QuotationNotFoundError",
    "QuotationExpiredError",
    "FreightNotFoundError",
    "FreightCalculationError",
]
