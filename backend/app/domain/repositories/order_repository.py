"""Interface de repositório para a entidade Order."""

from abc import ABC, abstractmethod
from typing import Optional, List

from app.domain.entities.order import Order, OrderStatus


class OrderRepository(ABC):
    """Contrato de persistência para pedidos."""

    @abstractmethod
    async def create(self, order: Order) -> Order:
        """Persiste um novo pedido.

        Args:
            order: Entidade Order validada.

        Returns:
            Order persistido.
        """
        ...

    @abstractmethod
    async def find_by_id(self, order_id: str) -> Optional[Order]:
        """Busca pedido por UUID.

        Args:
            order_id: UUID do pedido.

        Returns:
            Order encontrado ou None.
        """
        ...

    @abstractmethod
    async def find_by_quotation_id(self, quotation_id: str) -> Optional[Order]:
        """Busca pedido vinculado a uma cotação.

        Args:
            quotation_id: UUID da cotação.

        Returns:
            Order encontrado ou None.
        """
        ...

    @abstractmethod
    async def list_by_customer(
        self,
        customer_id: str,
        status: Optional[OrderStatus] = None,
        limit: int = 20,
        offset: int = 0,
    ) -> List[Order]:
        """Lista pedidos de um cliente com paginação.

        Args:
            customer_id: UUID do cliente.
            status: Filtro opcional por status.
            limit: Máximo de resultados por página.
            offset: Posição inicial para paginação.

        Returns:
            Lista de pedidos (pode ser vazia).
        """
        ...

    @abstractmethod
    async def update(self, order: Order) -> Order:
        """Persiste alterações de status em um pedido.

        Args:
            order: Entidade com status atualizado.

        Returns:
            Order atualizado.
        """
        ...

    @abstractmethod
    async def count_by_customer(self, customer_id: str) -> int:
        """Conta total de pedidos de um cliente.

        Args:
            customer_id: UUID do cliente.

        Returns:
            Número total de pedidos.
        """
        ...
