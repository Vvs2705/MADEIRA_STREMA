"""Service de pagamento — orquestra integração com Stripe.

Responsabilidades:
- Criar PaymentIntent no Stripe e registrar no banco.
- Confirmar pagamento via webhook (idempotente pelo stripe_id).
- Processar eventos do webhook sem lançar HTTPException.
- Lançar apenas exceções de domínio.
"""

import logging
from typing import Any, Dict, Optional, Protocol

from app.domain.entities.payment import Payment, PaymentStatus
from app.domain.entities.order import OrderStatus
from app.domain.repositories.payment_repository import PaymentRepository
from app.domain.repositories.order_repository import OrderRepository
from app.domain.exceptions.payment_exceptions import (
    PaymentNotFoundError,
    PaymentAlreadyProcessedError,
)
from app.domain.exceptions.order_exceptions import OrderNotFoundError
from app.domain.value_objects.money import Money

logger = logging.getLogger(__name__)


class StripeClient(Protocol):
    """Protocolo para cliente do Stripe.

    A implementação concreta fica em infrastructure/external/stripe_adapter.py.
    Mock de testes implementa o mesmo protocolo.
    """

    async def create_payment_intent(
        self,
        amount_cents: int,
        currency: str,
        metadata: Dict[str, str],
    ) -> Dict[str, Any]:
        """Cria PaymentIntent no Stripe e retorna dict com id e client_secret."""
        ...

    async def cancel_payment_intent(self, stripe_id: str) -> None:
        """Cancela PaymentIntent no Stripe."""
        ...

    def verify_webhook(self, payload: bytes, signature: str) -> Dict[str, Any]:
        """Valida assinatura do webhook e retorna evento decodificado."""
        ...


class PaymentService:
    """Orquestra pagamentos via Stripe.

    Args:
        payment_repo: Repositório de pagamentos.
        order_repo: Repositório de pedidos (para confirmar após pagamento).
        stripe_client: Cliente Stripe (real ou mock).
    """

    def __init__(
        self,
        payment_repo: PaymentRepository,
        order_repo: OrderRepository,
        stripe_client: StripeClient,
    ) -> None:
        self._payment_repo = payment_repo
        self._order_repo = order_repo
        self._stripe = stripe_client

    async def create_payment_intent(
        self, order_id: str
    ) -> tuple[Payment, str]:
        """Cria PaymentIntent no Stripe e persiste registro de pagamento.

        Args:
            order_id: ID do pedido a pagar.

        Returns:
            Tupla (Payment persistido, client_secret para o frontend).

        Raises:
            OrderNotFoundError: Se pedido não existir.
            ValueError: Se já existe pagamento ativo para o pedido.
        """
        order = await self._order_repo.find_by_id(order_id)
        if order is None:
            raise OrderNotFoundError(order_id)

        # Idempotência: verifica pagamento existente
        existing = await self._payment_repo.find_by_order_id(order_id)
        if existing is not None and existing.status not in (
            PaymentStatus.FAILED,
            PaymentStatus.CANCELLED,
        ):
            raise ValueError(
                f"Pedido '{order_id}' já possui pagamento ativo: '{existing.id}'."
            )

        logger.info(
            "creating_payment_intent",
            extra={"order_id": order_id},
        )

        stripe_response = await self._stripe.create_payment_intent(
            amount_cents=order.total.amount_cents,
            currency="brl",
            metadata={"order_id": order_id, "customer_id": order.customer_id},
        )

        payment = Payment.create(
            order_id=order_id,
            stripe_id=stripe_response["id"],
            valor_cents=order.total.amount_cents,
            metadata={"stripe_response": stripe_response.get("status")},
        )
        persisted = await self._payment_repo.create(payment)

        logger.info(
            "payment_intent_created",
            extra={"payment_id": persisted.id},
            # Nunca logar stripe_id ou client_secret inteiro
        )
        return persisted, stripe_response["client_secret"]

    async def handle_webhook(self, payload: bytes, signature: str) -> bool:
        """Processa evento do webhook Stripe de forma idempotente.

        Eventos tratados:
            payment_intent.succeeded → COMPLETED + confirma pedido
            payment_intent.payment_failed → FAILED
            payment_intent.canceled → CANCELLED

        Args:
            payload: Body raw da requisição HTTP.
            signature: Header 'Stripe-Signature'.

        Returns:
            True se evento processado, False se evento ignorado.

        Raises:
            ValueError: Se assinatura inválida (não é do Stripe).
        """
        try:
            event = self._stripe.verify_webhook(payload, signature)
        except Exception as exc:
            logger.warning("stripe_webhook_invalid_signature", extra={"error": str(exc)})
            raise ValueError(f"Assinatura do webhook inválida: {exc}")

        event_type: str = event.get("type", "")
        intent_data: Dict[str, Any] = event.get("data", {}).get("object", {})
        stripe_id: str = intent_data.get("id", "")

        logger.info(
            "stripe_webhook_received",
            extra={"event_type": event_type},
        )

        payment = await self._payment_repo.find_by_stripe_id(stripe_id)
        if payment is None:
            logger.warning(
                "stripe_webhook_payment_not_found",
                extra={"event_type": event_type},
            )
            return False

        if event_type == "payment_intent.succeeded":
            await self._handle_payment_succeeded(payment, intent_data)
        elif event_type == "payment_intent.payment_failed":
            failure_reason = intent_data.get("last_payment_error", {}).get("message")
            payment.mark_failed(reason=failure_reason)
            await self._payment_repo.update(payment)
            logger.info("payment_failed", extra={"payment_id": payment.id})
        elif event_type == "payment_intent.canceled":
            payment.cancel()
            await self._payment_repo.update(payment)
            logger.info("payment_cancelled", extra={"payment_id": payment.id})
        else:
            logger.debug("stripe_webhook_ignored", extra={"event_type": event_type})
            return False

        return True

    async def _handle_payment_succeeded(
        self, payment: Payment, intent_data: Dict[str, Any]
    ) -> None:
        """Marca pagamento como COMPLETED e confirma o pedido."""
        if payment.status == PaymentStatus.COMPLETED:
            logger.info(
                "stripe_webhook_idempotent_skip",
                extra={"payment_id": payment.id},
            )
            return

        payment.mark_completed(metadata={"payment_method": intent_data.get("payment_method_types")})
        await self._payment_repo.update(payment)

        # Confirma o pedido vinculado
        order = await self._order_repo.find_by_id(payment.order_id)
        if order and order.status == OrderStatus.PENDING:
            order.confirm()
            await self._order_repo.update(order)
            logger.info(
                "order_confirmed_after_payment",
                extra={"order_id": order.id, "payment_id": payment.id},
            )

    async def get_payment(self, payment_id: str) -> Payment:
        """Busca pagamento por ID interno.

        Raises:
            PaymentNotFoundError: Se não existir.
        """
        payment = await self._payment_repo.find_by_id(payment_id)
        if payment is None:
            raise PaymentNotFoundError(payment_id)
        return payment

    async def get_payment_by_order(self, order_id: str) -> Optional[Payment]:
        """Busca pagamento vinculado a um pedido. Retorna None se não existir."""
        return await self._payment_repo.find_by_order_id(order_id)
