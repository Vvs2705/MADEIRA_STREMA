"""Interface de repositório para a entidade Customer."""

from abc import ABC, abstractmethod
from typing import Optional

from app.domain.entities.customer import Customer


class CustomerRepository(ABC):
    """Contrato de persistência para clientes.

    Todas as operações são assíncronas para compatibilidade com
    SQLAlchemy async e outros backends de persistência.
    """

    @abstractmethod
    async def create(self, customer: Customer) -> Customer:
        """Persiste um novo cliente.

        Args:
            customer: Entidade Customer validada.

        Returns:
            Customer persistido (com id confirmado).

        Raises:
            CustomerAlreadyExistsError: Se CPF ou email já cadastrado.
        """
        ...

    @abstractmethod
    async def find_by_id(self, customer_id: str) -> Optional[Customer]:
        """Busca cliente por UUID.

        Args:
            customer_id: UUID do cliente.

        Returns:
            Customer encontrado ou None.
        """
        ...

    @abstractmethod
    async def find_by_cpf(self, cpf: str) -> Optional[Customer]:
        """Busca cliente por CPF (apenas dígitos).

        Args:
            cpf: CPF normalizado (11 dígitos).

        Returns:
            Customer encontrado ou None.
        """
        ...

    @abstractmethod
    async def find_by_email(self, email: str) -> Optional[Customer]:
        """Busca cliente por email.

        Args:
            email: Email em lowercase.

        Returns:
            Customer encontrado ou None.
        """
        ...

    @abstractmethod
    async def update(self, customer: Customer) -> Customer:
        """Persiste alterações em um cliente existente.

        Args:
            customer: Entidade com dados atualizados.

        Returns:
            Customer atualizado.
        """
        ...

    @abstractmethod
    async def exists_by_cpf(self, cpf: str) -> bool:
        """Verifica se existe cliente com o CPF informado.

        Args:
            cpf: CPF normalizado (11 dígitos).

        Returns:
            True se existir.
        """
        ...

    @abstractmethod
    async def exists_by_email(self, email: str) -> bool:
        """Verifica se existe cliente com o email informado.

        Args:
            email: Email em lowercase.

        Returns:
            True se existir.
        """
        ...
