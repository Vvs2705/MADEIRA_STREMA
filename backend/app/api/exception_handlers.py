"""Exception handlers globais — converte exceções de domínio em respostas HTTP.

Regra de arquitetura: HTTPException nunca é levantada na camada domain ou
application. Os handlers aqui fazem a conversão na borda da camada de API.
"""

import logging

from fastapi import Request
from fastapi.responses import JSONResponse

from app.domain.exceptions.quotation_exceptions import (
    QuotationNotFoundError,
    QuotationExpiredError,
)
from app.domain.exceptions.order_exceptions import (
    OrderNotFoundError,
    InvalidOrderStatusTransitionError,
)
from app.domain.exceptions.payment_exceptions import (
    PaymentNotFoundError,
    PaymentAlreadyProcessedError,
)
from app.domain.exceptions.customer_exceptions import (
    CustomerAlreadyExistsError,
    CustomerNotFoundError,
)

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Quotation handlers
# ---------------------------------------------------------------------------


async def quotation_not_found_handler(
    request: Request, exc: QuotationNotFoundError
) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={"detail": str(exc), "code": "QUOTATION_NOT_FOUND"},
    )


async def quotation_expired_handler(
    request: Request, exc: QuotationExpiredError
) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={"detail": str(exc), "code": "QUOTATION_EXPIRED"},
    )


# ---------------------------------------------------------------------------
# Order handlers
# ---------------------------------------------------------------------------


async def order_not_found_handler(
    request: Request, exc: OrderNotFoundError
) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={"detail": str(exc), "code": "ORDER_NOT_FOUND"},
    )


async def invalid_order_status_handler(
    request: Request, exc: InvalidOrderStatusTransitionError
) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={"detail": str(exc), "code": "INVALID_STATUS_TRANSITION"},
    )


# ---------------------------------------------------------------------------
# Payment handlers
# ---------------------------------------------------------------------------


async def payment_not_found_handler(
    request: Request, exc: PaymentNotFoundError
) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={"detail": str(exc), "code": "PAYMENT_NOT_FOUND"},
    )


async def payment_already_processed_handler(
    request: Request, exc: PaymentAlreadyProcessedError
) -> JSONResponse:
    return JSONResponse(
        status_code=409,
        content={"detail": str(exc), "code": "PAYMENT_ALREADY_PROCESSED"},
    )


# ---------------------------------------------------------------------------
# Customer/Auth handlers
# ---------------------------------------------------------------------------


async def customer_already_exists_handler(
    request: Request, exc: CustomerAlreadyExistsError
) -> JSONResponse:
    return JSONResponse(
        status_code=409,
        content={"detail": str(exc), "code": "CUSTOMER_ALREADY_EXISTS"},
    )


async def customer_not_found_handler(
    request: Request, exc: CustomerNotFoundError
) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={"detail": str(exc), "code": "CUSTOMER_NOT_FOUND"},
    )


# ---------------------------------------------------------------------------
# Erro de negócio genérico (ValueError do domínio)
# ---------------------------------------------------------------------------


async def domain_value_error_handler(
    request: Request, exc: ValueError
) -> JSONResponse:
    logger.warning(
        "domain_value_error",
        extra={"path": request.url.path, "error": str(exc)},
    )
    return JSONResponse(
        status_code=422,
        content={"detail": str(exc), "code": "BUSINESS_RULE_VIOLATION"},
    )
