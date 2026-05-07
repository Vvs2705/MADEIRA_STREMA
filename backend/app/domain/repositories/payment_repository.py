"""Interface de repositório para a entidade Payment."""

from abc import ABC, abstractmethod
from typing import Optional

from app.domain.entities.payment import Payment, PaymentStatus


class PaymentRepository(ABC):
    """Contrato de persistência para pagamentos."""

    @abstractmethod
    async def create(self, payment: Payment) -> Payment:
        """Persiste um novo registro de pagamento.

        Args:
            payment: Entidade Payment validada.

        Returns:
            Payment persistido.
        """
        ...

    @abstractmethod
    async def find_by_id(self, payment_id: str) -> Optional[Payment]:
        """Busca pagamento por UUID interno.

        Args:
            payment_id: UUID interno do pagamento.

        Returns:
            Payment encontrado ou None.
        """
        ...

    @abstractmethod
    async def find_by_order_id(self, order_id: str) -> Optional[Payment]:
        """Busca pagamento vinculado a um pedido.

        Args:
            order_id: UUID do pedido.

        Returns:
            Payment encontrado ou None.
        """
        ...

    @abstractmethod
    async def find_by_stripe_id(self, stripe_id: str) -> Optional[Payment]:
        """Busca pagamento pelo PaymentIntent ID do Stripe.

        Usado pelo webhook handler para idempotência.

        Args:
            stripe_id: PaymentIntent ID (pi_xxx).

        Returns:
            Payment encontrado ou None.
        """
        ...

    @abstractmethod
    async def update_status(
        self,
        payment_id: str,
        status: PaymentStatus,
    ) -> Payment:
        """Atualiza status do pagamento (chamado pelo webhook handler).

        Args:
            payment_id: UUID interno do pagamento.
            status: Novo status.

        Returns:
            Payment com status atualizado.
        """
        ...

    @abstractmethod
    async def find_by_stripe_event_id(self, event_id: str) -> Optional[Payment]:
        """Busca pagamento que foi processado por um determinado Stripe Event ID.

        Usado para garantir idempotência no webhook handler: se o evento
        já foi processado, o pagamento terá stripe_event_id preenchido.

        Args:
            event_id: Stripe Event ID (evt_xxx).

        Returns:
            Payment encontrado ou None.
        """
        ...

    @abstractmethod
    async def update(self, payment: Payment) -> Payment:
        """Persiste alterações completas em um pagamento.

        Args:
            payment: Entidade com dados atualizados.

        Returns:
            Payment atualizado.
        """
        ...
