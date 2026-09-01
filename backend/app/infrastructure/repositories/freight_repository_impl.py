"""Implementação concreta de FreightRepository com SQLAlchemy."""

import logging
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.freight import Freight
from app.domain.repositories.freight_repository import FreightRepository
from app.infrastructure.database.models import FreightModel
from app.infrastructure.repositories.mappers import freight_from_model, freight_to_model

logger = logging.getLogger(__name__)


class SQLAlchemyFreightRepository(FreightRepository):
    """Repositório de fretes usando SQLAlchemy async."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, freight: Freight) -> Freight:
        model = freight_to_model(freight)
        self._session.add(model)
        await self._session.flush()
        logger.info(
            "Freight criado: id=%s order_id=%s melhor_envio_id=%s",
            freight.id,
            freight.order_id,
            freight.melhor_envio_id,
        )
        return freight_from_model(model)

    async def find_by_id(self, freight_id: str) -> Optional[Freight]:
        result = await self._session.execute(
            select(FreightModel).where(FreightModel.id == freight_id)
        )
        model = result.scalar_one_or_none()
        return freight_from_model(model) if model else None

    async def find_by_order_id(self, order_id: str) -> Optional[Freight]:
        result = await self._session.execute(
            select(FreightModel).where(FreightModel.order_id == order_id)
        )
        model = result.scalar_one_or_none()
        return freight_from_model(model) if model else None

    async def find_by_melhor_envio_id(self, melhor_envio_id: str) -> Optional[Freight]:
        result = await self._session.execute(
            select(FreightModel).where(
                FreightModel.melhor_envio_id == melhor_envio_id
            )
        )
        model = result.scalar_one_or_none()
        return freight_from_model(model) if model else None

    async def update(self, freight: Freight) -> Freight:
        result = await self._session.execute(
            select(FreightModel).where(FreightModel.id == freight.id)
        )
        model = result.scalar_one_or_none()
        if not model:
            from app.domain.exceptions.freight_exceptions import FreightNotFoundError
            raise FreightNotFoundError(freight.id)

        model.status = freight.status
        model.rastreamento = freight.rastreamento
        model.updated_at = freight.updated_at
        await self._session.flush()
        logger.info("Freight atualizado: id=%s status=%s", freight.id, freight.status)
        return freight_from_model(model)


FreightRepositoryImpl = SQLAlchemyFreightRepository

