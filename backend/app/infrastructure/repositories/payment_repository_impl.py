"""Implementação concreta de PaymentRepository com SQLAlchemy."""

import logging
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.payment import Payment, PaymentStatus
from app.domain.repositories.payment_repository import PaymentRepository
from app.infrastructure.database.models import PaymentModel
from app.infrastructure.repositories.mappers import payment_from_model, payment_to_model

logger = logging.getLogger(__name__)


class SQLAlchemyPaymentRepository(PaymentRepository):
    """Repositório de pagamentos usando SQLAlchemy async."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, payment: Payment) -> Payment:
        model = payment_to_model(payment)
        self._session.add(model)
        await self._session.flush()
        logger.info(
            "Payment criado: id=%s order_id=%s stripe_id=%s",
            payment.id,
            payment.order_id,
            payment.stripe_id,
        )
        return payment_from_model(model)

    async def find_by_id(self, payment_id: str) -> Optional[Payment]:
        result = await self._session.execute(
            select(PaymentModel).where(PaymentModel.id == payment_id)
        )
        model = result.scalar_one_or_none()
        return payment_from_model(model) if model else None

    async def find_by_order_id(self, order_id: str) -> Optional[Payment]:
        result = await self._session.execute(
            select(PaymentModel).where(PaymentModel.order_id == order_id)
        )
        model = result.scalar_one_or_none()
        return payment_from_model(model) if model else None

    async def find_by_stripe_id(self, stripe_id: str) -> Optional[Payment]:
        result = await self._session.execute(
            select(PaymentModel).where(PaymentModel.stripe_id == stripe_id)
        )
        model = result.scalar_one_or_none()
        return payment_from_model(model) if model else None

    async def find_by_stripe_event_id(self, event_id: str) -> Optional[Payment]:
        result = await self._session.execute(
            select(PaymentModel).where(PaymentModel.stripe_event_id == event_id)
        )
        model = result.scalar_one_or_none()
        return payment_from_model(model) if model else None

    async def update_status(
        self,
        payment_id: str,
        status: PaymentStatus,
    ) -> Payment:
        """Atualiza apenas o status — operação idempotente para webhooks."""
        result = await self._session.execute(
            select(PaymentModel).where(PaymentModel.id == payment_id)
        )
        model = result.scalar_one_or_none()
        if not model:
            from app.domain.exceptions.payment_exceptions import PaymentNotFoundError
            raise PaymentNotFoundError(payment_id)

        model.status = status
        from datetime import datetime
        model.updated_at = datetime.utcnow()
        await self._session.flush()
        logger.info("Payment status atualizado: id=%s status=%s", payment_id, status)
        return payment_from_model(model)

    async def update(self, payment: Payment) -> Payment:
        result = await self._session.execute(
            select(PaymentModel).where(PaymentModel.id == payment.id)
        )
        model = result.scalar_one_or_none()
        if not model:
            from app.domain.exceptions.payment_exceptions import PaymentNotFoundError
            raise PaymentNotFoundError(payment.id)

        model.status = payment.status
        model.payment_metadata = payment.metadata
        model.stripe_charge_id = payment.stripe_charge_id
        model.stripe_event_id = payment.stripe_event_id
        model.updated_at = payment.updated_at
        await self._session.flush()
        logger.info("Payment atualizado: id=%s status=%s", payment.id, payment.status)
        return payment_from_model(model)


PaymentRepositoryImpl = SQLAlchemyPaymentRepository

