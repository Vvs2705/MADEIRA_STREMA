"""Service de pedidos — orquestra criação e atualização de status.

Responsabilidades:
- Validar que cotação está APPROVED antes de criar pedido.
- Impedir duplicata: uma cotação → um único pedido.
- Persistir via OrderRepository.
- Lançar exceções de domínio.
"""

import logging
from typing import List, Optional

from app.domain.entities.order import Order, OrderStatus
from app.domain.entities.quotation import QuotationStatus
from app.domain.repositories.order_repository import OrderRepository
from app.domain.repositories.quotation_repository import QuotationRepository
from app.domain.exceptions.order_exceptions import (
    OrderNotFoundError,
    InvalidOrderStatusTransitionError,
)
from app.domain.exceptions.quotation_exceptions import (
    QuotationNotFoundError,
    QuotationExpiredError,
)

logger = logging.getLogger(__name__)


class OrderService:
    """Orquestra operações sobre pedidos.

    Args:
        order_repo: Implementação concreta do repositório de pedidos.
        quotation_repo: Repositório de cotações para validação.
    """

    def __init__(
        self,
        order_repo: OrderRepository,
        quotation_repo: QuotationRepository,
    ) -> None:
        self._order_repo = order_repo
        self._quotation_repo = quotation_repo

    async def create_order(
        self,
        customer_id: str,
        quotation_id: str,
        observacoes: Optional[str] = None,
    ) -> Order:
        """Cria pedido a partir de cotação aprovada.

        Args:
            customer_id: ID do cliente.
            quotation_id: ID da cotação APPROVED.
            observacoes: Texto livre opcional.

        Returns:
            Novo pedido com status PENDING.

        Raises:
            QuotationNotFoundError: Se cotação não existir.
            QuotationExpiredError: Se cotação expirou.
            ValueError: Se cotação não está APPROVED ou já tem pedido.
        """
        quotation = await self._quotation_repo.find_by_id(quotation_id)
        if quotation is None:
            raise QuotationNotFoundError(quotation_id)

        if quotation.is_expired:
            raise QuotationExpiredError(quotation_id)

        if quotation.status != QuotationStatus.APPROVED:
            raise ValueError(
                f"Cotação '{quotation_id}' não está aprovada. "
                f"Status atual: '{quotation.status.value}'. "
                "Apenas cotações APPROVED podem gerar pedidos."
            )

        # Idempotência: impede duplicata cotação → pedido
        existing = await self._order_repo.find_by_quotation_id(quotation_id)
        if existing is not None:
            raise ValueError(
                f"Cotação '{quotation_id}' já possui pedido vinculado: '{existing.id}'."
            )

        logger.info(
            "creating_order",
            extra={"customer_id": customer_id, "quotation_id": quotation_id},
        )

        order = Order.create_from_quotation(
            customer_id=customer_id,
            quotation_id=quotation_id,
            total_cents=quotation.valor_total.amount_cents,
            observacoes=observacoes,
        )
        persisted = await self._order_repo.create(order)

        logger.info(
            "order_created",
            extra={"order_id": persisted.id, "status": persisted.status.value},
        )
        return persisted

    async def get_order(self, order_id: str) -> Order:
        """Busca pedido por ID.

        Raises:
            OrderNotFoundError: Se não existir.
        """
        order = await self._order_repo.find_by_id(order_id)
        if order is None:
            raise OrderNotFoundError(order_id)
        return order

    async def list_orders(
        self,
        customer_id: str,
        status: Optional[OrderStatus] = None,
        limit: int = 20,
        offset: int = 0,
    ) -> List[Order]:
        """Lista pedidos de um cliente com paginação opcional por status."""
        return await self._order_repo.list_by_customer(
            customer_id=customer_id,
            status=status,
            limit=limit,
            offset=offset,
        )

    async def update_order_status(
        self,
        order_id: str,
        new_status: OrderStatus,
        admin_id: str,
    ) -> Order:
        """Gerente atualiza status do pedido seguindo o grafo de transições.

        Transições válidas:
            PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED
            PENDING | CONFIRMED → CANCELLED

        Args:
            order_id: ID do pedido.
            new_status: Status de destino.
            admin_id: ID do admin executor (auditoria).

        Returns:
            Pedido com status atualizado.

        Raises:
            OrderNotFoundError: Se pedido não existir.
            InvalidOrderStatusTransitionError: Se transição inválida.
        """
        order = await self.get_order(order_id)

        logger.info(
            "updating_order_status",
            extra={
                "order_id": order_id,
                "from_status": order.status.value,
                "to_status": new_status.value,
                "admin_id": admin_id,
            },
        )

        # Delega ao domínio a validação da transição
        match new_status:
            case OrderStatus.CONFIRMED:
                order.confirm()
            case OrderStatus.PROCESSING:
                order.start_processing()
            case OrderStatus.SHIPPED:
                order.ship()
            case OrderStatus.DELIVERED:
                order.deliver()
            case OrderStatus.CANCELLED:
                order.cancel()
            case _:
                raise InvalidOrderStatusTransitionError(
                    order.status.value, new_status.value
                )

        updated = await self._order_repo.update(order)

        logger.info(
            "order_status_updated",
            extra={"order_id": order_id, "new_status": updated.status.value},
        )
        return updated

    async def cancel_order(self, order_id: str, customer_id: str) -> Order:
        """Cliente cancela próprio pedido (apenas PENDING ou CONFIRMED).

        Args:
            order_id: ID do pedido.
            customer_id: ID do cliente (verificação de ownership).

        Returns:
            Pedido cancelado.

        Raises:
            OrderNotFoundError: Se não existir.
            ValueError: Se o pedido não pertence ao cliente ou não pode ser cancelado.
        """
        order = await self.get_order(order_id)

        if order.customer_id != customer_id:
            raise ValueError(
                f"Pedido '{order_id}' não pertence ao cliente '{customer_id}'."
            )

        logger.info(
            "customer_cancelling_order",
            extra={"order_id": order_id, "customer_id": customer_id},
        )

        order.cancel()
        updated = await self._order_repo.update(order)

        logger.info("order_cancelled", extra={"order_id": order_id})
        return updated
