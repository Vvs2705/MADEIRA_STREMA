"""Implementação concreta de OrderRepository com SQLAlchemy."""

import logging
from typing import List, Optional

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.order import Order, OrderStatus
from app.domain.repositories.order_repository import OrderRepository
from app.infrastructure.database.models import OrderModel
from app.infrastructure.repositories.mappers import order_from_model, order_to_model

logger = logging.getLogger(__name__)


class SQLAlchemyOrderRepository(OrderRepository):
    """Repositório de pedidos usando SQLAlchemy async."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, order: Order) -> Order:
        model = order_to_model(order)
        self._session.add(model)
        await self._session.flush()
        logger.info(
            "Order criado: id=%s customer_id=%s quotation_id=%s",
            order.id,
            order.customer_id,
            order.quotation_id,
        )
        return order_from_model(model)

    async def find_by_id(self, order_id: str) -> Optional[Order]:
        result = await self._session.execute(
            select(OrderModel).where(OrderModel.id == order_id)
        )
        model = result.scalar_one_or_none()
        return order_from_model(model) if model else None

    async def find_by_quotation_id(self, quotation_id: str) -> Optional[Order]:
        result = await self._session.execute(
            select(OrderModel).where(OrderModel.quotation_id == quotation_id)
        )
        model = result.scalar_one_or_none()
        return order_from_model(model) if model else None

    async def list_by_customer(
        self,
        customer_id: str,
        status: Optional[OrderStatus] = None,
        limit: int = 20,
        offset: int = 0,
    ) -> List[Order]:
        query = select(OrderModel).where(OrderModel.customer_id == customer_id)
        if status:
            query = query.where(OrderModel.status == status)
        query = (
            query.order_by(OrderModel.data_pedido.desc())
            .limit(limit)
            .offset(offset)
        )
        result = await self._session.execute(query)
        return [order_from_model(m) for m in result.scalars().all()]

    async def update(self, order: Order) -> Order:
        result = await self._session.execute(
            select(OrderModel).where(OrderModel.id == order.id)
        )
        model = result.scalar_one_or_none()
        if not model:
            from app.domain.exceptions.order_exceptions import OrderNotFoundError
            raise OrderNotFoundError(order.id)

        model.status = order.status
        model.updated_at = order.updated_at
        model.observacoes = order.observacoes
        await self._session.flush()
        logger.info("Order atualizado: id=%s status=%s", order.id, order.status)
        return order_from_model(model)

    async def count_by_customer(self, customer_id: str) -> int:
        result = await self._session.execute(
            select(func.count(OrderModel.id)).where(
                OrderModel.customer_id == customer_id
            )
        )
        return result.scalar_one() or 0


OrderRepositoryImpl = SQLAlchemyOrderRepository

