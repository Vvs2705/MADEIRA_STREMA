"""Interface de repositório para a entidade AdminUser."""

from abc import ABC, abstractmethod
from typing import Optional, List

from app.domain.entities.admin_user import AdminUser, AdminRole


class AdminUserRepository(ABC):
    """Contrato de persistência para usuários administrativos."""

    @abstractmethod
    async def create(self, admin: AdminUser) -> AdminUser:
        """Persiste um novo usuário administrativo.

        Args:
            admin: Entidade AdminUser validada (senha já hasheada).

        Returns:
            AdminUser persistido.

        Raises:
            ValueError: Se email já cadastrado.
        """
        ...

    @abstractmethod
    async def find_by_id(self, admin_id: str) -> Optional[AdminUser]:
        """Busca usuário administrativo por UUID.

        Args:
            admin_id: UUID do admin.

        Returns:
            AdminUser encontrado ou None.
        """
        ...

    @abstractmethod
    async def find_by_email(self, email: str) -> Optional[AdminUser]:
        """Busca usuário administrativo por email.

        Usado no processo de autenticação.

        Args:
            email: Email em lowercase.

        Returns:
            AdminUser encontrado ou None.
        """
        ...

    @abstractmethod
    async def list_by_role(self, role: AdminRole) -> List[AdminUser]:
        """Lista usuários administrativos com um role específico.

        Args:
            role: Role a filtrar.

        Returns:
            Lista de AdminUser (pode ser vazia).
        """
        ...

    @abstractmethod
    async def update(self, admin: AdminUser) -> AdminUser:
        """Persiste alterações em um usuário administrativo.

        Usado para: atualizar role, registrar ultimo_login, desativar.

        Args:
            admin: Entidade com dados atualizados.

        Returns:
            AdminUser atualizado.
        """
        ...

    @abstractmethod
    async def exists_by_email(self, email: str) -> bool:
        """Verifica se existe admin com o email informado.

        Args:
            email: Email em lowercase.

        Returns:
            True se existir.
        """
        ...
