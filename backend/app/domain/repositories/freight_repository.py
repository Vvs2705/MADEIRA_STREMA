"""Interface de repositório para a entidade Freight."""

from abc import ABC, abstractmethod
from typing import Optional

from app.domain.entities.freight import Freight, FreightStatus


class FreightRepository(ABC):
    """Contrato de persistência para fretes."""

    @abstractmethod
    async def create(self, freight: Freight) -> Freight:
        """Persiste um novo registro de frete.

        Args:
            freight: Entidade Freight validada.

        Returns:
            Freight persistido.
        """
        ...

    @abstractmethod
    async def find_by_id(self, freight_id: str) -> Optional[Freight]:
        """Busca frete por UUID interno.

        Args:
            freight_id: UUID interno do frete.

        Returns:
            Freight encontrado ou None.
        """
        ...

    @abstractmethod
    async def find_by_order_id(self, order_id: str) -> Optional[Freight]:
        """Busca frete vinculado a um pedido.

        Args:
            order_id: UUID do pedido.

        Returns:
            Freight encontrado ou None.
        """
        ...

    @abstractmethod
    async def find_by_melhor_envio_id(self, melhor_envio_id: str) -> Optional[Freight]:
        """Busca frete pelo ID da plataforma Melhor Envio.

        Usado para atualização de status via webhook.

        Args:
            melhor_envio_id: ID do envio no Melhor Envio.

        Returns:
            Freight encontrado ou None.
        """
        ...

    @abstractmethod
    async def update(self, freight: Freight) -> Freight:
        """Persiste alterações de status e rastreamento em um frete.

        Args:
            freight: Entidade com dados atualizados.

        Returns:
            Freight atualizado.
        """
        ...
