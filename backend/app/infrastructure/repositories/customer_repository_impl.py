"""Implementação concreta de CustomerRepository com SQLAlchemy."""

import logging
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.customer import Customer
from app.domain.repositories.customer_repository import CustomerRepository
from app.domain.exceptions.customer_exceptions import CustomerAlreadyExistsError
from app.infrastructure.database.models import CustomerModel
from app.infrastructure.repositories.mappers import customer_from_model, customer_to_model

logger = logging.getLogger(__name__)


class SQLAlchemyCustomerRepository(CustomerRepository):
    """Repositório de clientes usando SQLAlchemy async."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, customer: Customer) -> Customer:
        # Verifica unicidade antes de persistir
        if await self.exists_by_cpf(customer.cpf.value):
            raise CustomerAlreadyExistsError("cpf", customer.cpf.formatted)
        if await self.exists_by_email(customer.email.value):
            raise CustomerAlreadyExistsError("email", customer.email.value)

        model = customer_to_model(customer)
        self._session.add(model)
        await self._session.flush()  # Envia ao banco sem commit (transação ativa)

        logger.info("Customer criado: id=%s cpf=%s", customer.id, customer.cpf.formatted)
        return customer_from_model(model)

    async def find_by_id(self, customer_id: str) -> Optional[Customer]:
        result = await self._session.execute(
            select(CustomerModel).where(CustomerModel.id == customer_id)
        )
        model = result.scalar_one_or_none()
        return customer_from_model(model) if model else None

    async def find_by_cpf(self, cpf: str) -> Optional[Customer]:
        # Normaliza para apenas dígitos antes de buscar
        normalized = "".join(filter(str.isdigit, cpf))
        result = await self._session.execute(
            select(CustomerModel).where(CustomerModel.cpf == normalized)
        )
        model = result.scalar_one_or_none()
        return customer_from_model(model) if model else None

    async def find_by_email(self, email: str) -> Optional[Customer]:
        result = await self._session.execute(
            select(CustomerModel).where(CustomerModel.email == email.lower().strip())
        )
        model = result.scalar_one_or_none()
        return customer_from_model(model) if model else None

    async def update(self, customer: Customer) -> Customer:
        result = await self._session.execute(
            select(CustomerModel).where(CustomerModel.id == customer.id)
        )
        model = result.scalar_one_or_none()
        if not model:
            from app.domain.exceptions.customer_exceptions import CustomerNotFoundError
            raise CustomerNotFoundError(customer.id)

        # Atualiza campos
        model.nome = customer.nome
        model.email = customer.email.value
        model.cep = customer.cep.value
        model.telefone = customer.telefone
        model.ativo = customer.ativo
        model.updated_at = customer.updated_at

        await self._session.flush()
        logger.info("Customer atualizado: id=%s", customer.id)
        return customer_from_model(model)

    async def exists_by_cpf(self, cpf: str) -> bool:
        normalized = "".join(filter(str.isdigit, cpf))
        result = await self._session.execute(
            select(CustomerModel.id).where(CustomerModel.cpf == normalized)
        )
        return result.scalar_one_or_none() is not None

    async def exists_by_email(self, email: str) -> bool:
        result = await self._session.execute(
            select(CustomerModel.id).where(
                CustomerModel.email == email.lower().strip()
            )
        )
        return result.scalar_one_or_none() is not None
