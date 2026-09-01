from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api.admin import router as admin_router
from app.api.webhooks import router as webhooks_router
from app.api.v1.freight import router as freight_router
from app.api.v1.quotations import router as quotations_router
from app.api.v1.orders import router as orders_router

from app.domain.exceptions.quotation_exceptions import QuotationNotFoundError, QuotationExpiredError
from app.domain.exceptions.order_exceptions import OrderNotFoundError, InvalidOrderStatusTransitionError
from app.domain.exceptions.payment_exceptions import PaymentNotFoundError, PaymentAlreadyProcessedError
from app.domain.exceptions.customer_exceptions import CustomerAlreadyExistsError, CustomerNotFoundError
from app.domain.exceptions.freight_exceptions import (
    FreightAlreadyExistsError,
    FreightCalculationError,
    FreightNotFoundError,
)
from app.api.exception_handlers import (
    quotation_not_found_handler,
    quotation_expired_handler,
    order_not_found_handler,
    invalid_order_status_handler,
    payment_not_found_handler,
    payment_already_processed_handler,
    customer_already_exists_handler,
    customer_not_found_handler,
    freight_already_exists_handler,
    freight_calculation_handler,
    freight_not_found_handler,
    domain_value_error_handler,
)

app = FastAPI(
    title='Madeireira Strema API',
    description='Backend API para Madeireira Strema - E-commerce B2B e sistema de gestão de paletes.',
    version='1.0.0',
    docs_url="/docs" if settings.is_development else None,
    redoc_url="/redoc" if settings.is_development else None,
    openapi_url="/openapi.json" if settings.is_development else None,
)

# CORS
origins = [
    settings.FRONTEND_URL,
    'http://localhost:3000',
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)

# Exception handlers
app.add_exception_handler(QuotationNotFoundError, quotation_not_found_handler)
app.add_exception_handler(QuotationExpiredError, quotation_expired_handler)
app.add_exception_handler(OrderNotFoundError, order_not_found_handler)
app.add_exception_handler(InvalidOrderStatusTransitionError, invalid_order_status_handler)
app.add_exception_handler(PaymentNotFoundError, payment_not_found_handler)
app.add_exception_handler(PaymentAlreadyProcessedError, payment_already_processed_handler)
app.add_exception_handler(CustomerAlreadyExistsError, customer_already_exists_handler)
app.add_exception_handler(CustomerNotFoundError, customer_not_found_handler)
app.add_exception_handler(FreightAlreadyExistsError, freight_already_exists_handler)
app.add_exception_handler(FreightCalculationError, freight_calculation_handler)
app.add_exception_handler(FreightNotFoundError, freight_not_found_handler)
app.add_exception_handler(ValueError, domain_value_error_handler)

# Routers
app.include_router(admin_router, prefix='/api')
app.include_router(webhooks_router, prefix='/api')
app.include_router(freight_router, prefix='/api/v1')
app.include_router(quotations_router, prefix='/api/v1')
app.include_router(orders_router, prefix='/api/v1')

@app.get('/health')
async def health_check():
    return {'status': 'ok', 'environment': settings.ENVIRONMENT}
