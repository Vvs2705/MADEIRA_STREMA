from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional, Annotated

from app.application.dtos.order_dtos import CreateOrderRequest, OrderResponse
from app.application.services.order_service import OrderService
from app.application.services.stripe_service import StripeService
from app.infrastructure.database.session import get_session
from app.infrastructure.repositories.order_repository_impl import SQLAlchemyOrderRepository
from app.infrastructure.repositories.quotation_repository_impl import SQLAlchemyQuotationRepository
from app.infrastructure.repositories.payment_repository_impl import SQLAlchemyPaymentRepository
from app.infrastructure.external.stripe_adapter import StripeAdapter
from app.infrastructure.auth.dependencies import get_current_customer

router = APIRouter(tags=['orders'])

async def get_order_service(
    session: AsyncSession = Depends(get_session)
) -> OrderService:
    order_repo = SQLAlchemyOrderRepository(session)
    quot_repo = SQLAlchemyQuotationRepository(session)
    return OrderService(order_repo=order_repo, quotation_repo=quot_repo)

async def get_stripe_service(
    session: AsyncSession = Depends(get_session)
) -> StripeService:
    payment_repo = SQLAlchemyPaymentRepository(session)
    order_repo = SQLAlchemyOrderRepository(session)
    stripe_client = StripeAdapter()
    return StripeService(payment_repo=payment_repo, order_repo=order_repo, stripe_client=stripe_client)

@router.post('/orders', response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
async def create_order(
    request: CreateOrderRequest,
    customer: Annotated[dict, Depends(get_current_customer)],
    service: OrderService = Depends(get_order_service),
) -> OrderResponse:
    # Validação IDOR: garante que o cliente logado só cria pedido para si mesmo
    if request.customer_id != customer["sub"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso negado: ID do cliente no corpo da requisição não corresponde ao usuário autenticado."
        )
    order = await service.create_order(
        customer_id=request.customer_id,
        quotation_id=request.quotation_id,
        observacoes=request.observacoes,
    )
    return OrderResponse.from_entity(order)

@router.post('/orders/{order_id}/payment-intent', status_code=status.HTTP_201_CREATED)
async def create_payment_intent(
    order_id: str,
    request: dict,
    customer: Annotated[dict, Depends(get_current_customer)],
    service: StripeService = Depends(get_stripe_service),
):
    # Validação IDOR: garante que o cliente logado é o proprietário do pedido
    order_repo = service._order_repo
    order = await order_repo.find_by_id(order_id)
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pedido não encontrado."
        )
    if order.customer_id != customer["sub"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso negado: o pedido não pertence ao usuário autenticado."
        )

    amount_cents = request.get('amount_cents')
    try:
        payment, client_secret = await service.create_payment_intent(
            order_id=order_id,
            amount_cents=amount_cents,
        )
        return {
            'payment_id': payment.id,
            'stripe_id': payment.stripe_id,
            'status': payment.status.value.lower(),
            'amount': payment.valor.amount_cents,
            'client_secret': client_secret,
        }
    except ValueError as e:
        if 'já possui pagamento ativo' in str(e) or 'already active' in str(e) or 'possui pagamento' in str(e):
            return JSONResponse(
                status_code=status.HTTP_409_CONFLICT,
                content={'detail': str(e), 'code': 'PAYMENT_ALREADY_ACTIVE'},
            )
        raise e
