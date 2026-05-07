"""Implementação concreta de AdminUserRepository com SQLAlchemy."""

import logging
from typing import List, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.entities.admin_user import AdminUser, AdminRole
from app.domain.repositories.admin_user_repository import AdminUserRepository
from app.infrastructure.database.models import AdminUserModel
from app.infrastructure.repositories.mappers import admin_from_model, admin_to_model

logger = logging.getLogger(__name__)


class SQLAlchemyAdminUserRepository(AdminUserRepository):
    """Repositório de usuários administrativos usando SQLAlchemy async."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, admin: AdminUser) -> AdminUser:
        if await self.exists_by_email(admin.email.value):
            raise ValueError(
                f"Usuário administrativo já cadastrado com email '{admin.email.value}'."
            )
        model = admin_to_model(admin)
        self._session.add(model)
        await self._session.flush()
        logger.info(
            "AdminUser criado: id=%s email=%s role=%s",
            admin.id,
            admin.email.value,
            admin.role,
        )
        return admin_from_model(model)

    async def find_by_id(self, admin_id: str) -> Optional[AdminUser]:
        result = await self._session.execute(
            select(AdminUserModel).where(AdminUserModel.id == admin_id)
        )
        model = result.scalar_one_or_none()
        return admin_from_model(model) if model else None

    async def find_by_email(self, email: str) -> Optional[AdminUser]:
        result = await self._session.execute(
            select(AdminUserModel).where(
                AdminUserModel.email == email.lower().strip()
            )
        )
        model = result.scalar_one_or_none()
        return admin_from_model(model) if model else None

    async def list_by_role(self, role: AdminRole) -> List[AdminUser]:
        result = await self._session.execute(
            select(AdminUserModel).where(AdminUserModel.role == role)
        )
        return [admin_from_model(m) for m in result.scalars().all()]

    async def update(self, admin: AdminUser) -> AdminUser:
        result = await self._session.execute(
            select(AdminUserModel).where(AdminUserModel.id == admin.id)
        )
        model = result.scalar_one_or_none()
        if not model:
            raise ValueError(f"AdminUser não encontrado: '{admin.id}'.")

        model.nome = admin.nome
        model.role = admin.role
        model.ativo = admin.ativo
        model.ultimo_login = admin.ultimo_login
        model.updated_at = admin.updated_at
        await self._session.flush()
        logger.info("AdminUser atualizado: id=%s role=%s", admin.id, admin.role)
        return admin_from_model(model)

    async def exists_by_email(self, email: str) -> bool:
        result = await self._session.execute(
            select(AdminUserModel.id).where(
                AdminUserModel.email == email.lower().strip()
            )
        )
        return result.scalar_one_or_none() is not None
