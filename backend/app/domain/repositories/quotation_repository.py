"""Interface de repositório para a entidade Quotation."""

from abc import ABC, abstractmethod
from typing import Optional, List

from app.domain.entities.quotation import Quotation, QuotationStatus


class QuotationRepository(ABC):
    """Contrato de persistência para cotações."""

    @abstractmethod
    async def create(self, quotation: Quotation) -> Quotation:
        """Persiste uma nova cotação.

        Args:
            quotation: Entidade Quotation validada.

        Returns:
            Quotation persistida.
        """
        ...

    @abstractmethod
    async def find_by_id(self, quotation_id: str) -> Optional[Quotation]:
        """Busca cotação por UUID.

        Args:
            quotation_id: UUID da cotação.

        Returns:
            Quotation encontrada ou None.
        """
        ...

    @abstractmethod
    async def list_by_customer(
        self,
        customer_id: str,
        status: Optional[QuotationStatus] = None,
        limit: int = 20,
        offset: int = 0,
    ) -> List[Quotation]:
        """Lista cotações de um cliente com paginação.

        Args:
            customer_id: UUID do cliente.
            status: Filtro opcional por status.
            limit: Máximo de resultados por página.
            offset: Posição inicial para paginação.

        Returns:
            Lista de cotações (pode ser vazia).
        """
        ...

    @abstractmethod
    async def update(self, quotation: Quotation) -> Quotation:
        """Persiste alterações de status em uma cotação.

        Args:
            quotation: Entidade com status atualizado.

        Returns:
            Quotation atualizada.
        """
        ...

    @abstractmethod
    async def list_pending_expired(self) -> List[Quotation]:
        """Lista cotações PENDING que passaram do prazo de validade.

        Usado por job schedulado para marcar como EXPIRED.

        Returns:
            Lista de cotações expiradas não processadas.
        """
        ...
