"""Implementação concreta de QuotationRepository com SQLAlchemy."""

import logging
from datetime import datetime
from typing import List, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.quotation import Quotation, QuotationStatus
from app.domain.repositories.quotation_repository import QuotationRepository
from app.infrastructure.database.models import QuotationModel
from app.infrastructure.repositories.mappers import quotation_from_model, quotation_to_model

logger = logging.getLogger(__name__)


class SQLAlchemyQuotationRepository(QuotationRepository):
    """Repositório de cotações usando SQLAlchemy async."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, quotation: Quotation) -> Quotation:
        model = quotation_to_model(quotation)
        self._session.add(model)
        await self._session.flush()
        logger.info("Quotation criada: id=%s customer_id=%s", quotation.id, quotation.customer_id)
        return quotation_from_model(model)

    async def find_by_id(self, quotation_id: str) -> Optional[Quotation]:
        result = await self._session.execute(
            select(QuotationModel).where(QuotationModel.id == quotation_id)
        )
        model = result.scalar_one_or_none()
        return quotation_from_model(model) if model else None

    async def list_by_customer(
        self,
        customer_id: str,
        status: Optional[QuotationStatus] = None,
        limit: int = 20,
        offset: int = 0,
    ) -> List[Quotation]:
        query = select(QuotationModel).where(
            QuotationModel.customer_id == customer_id
        )
        if status:
            query = query.where(QuotationModel.status == status)
        query = (
            query.order_by(QuotationModel.data_cotacao.desc())
            .limit(limit)
            .offset(offset)
        )
        result = await self._session.execute(query)
        return [quotation_from_model(m) for m in result.scalars().all()]

    async def update(self, quotation: Quotation) -> Quotation:
        result = await self._session.execute(
            select(QuotationModel).where(QuotationModel.id == quotation.id)
        )
        model = result.scalar_one_or_none()
        if not model:
            from app.domain.exceptions.quotation_exceptions import QuotationNotFoundError
            raise QuotationNotFoundError(quotation.id)

        model.status = quotation.status
        model.expires_at = quotation.expires_at
        await self._session.flush()
        logger.info("Quotation atualizada: id=%s status=%s", quotation.id, quotation.status)
        return quotation_from_model(model)

    async def list_pending_expired(self) -> List[Quotation]:
        """Busca cotações PENDING que expiraram (expires_at < agora)."""
        now = datetime.utcnow()
        result = await self._session.execute(
            select(QuotationModel).where(
                QuotationModel.status == QuotationStatus.PENDING,
                QuotationModel.expires_at < now,
            )
        )
        return [quotation_from_model(m) for m in result.scalars().all()]


QuotationRepositoryImpl = SQLAlchemyQuotationRepository

