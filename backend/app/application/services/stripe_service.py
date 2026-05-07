"""StripeService — ponto de entrada para todas as operações de pagamento Stripe.

Responsabilidades:
- Criar PaymentIntent e registrar pagamento no banco.
- Confirmar pagamento via webhook (idempotente por stripe_event_id).
- Processar reembolsos com rastreabilidade.
- Nunca lançar HTTPException — apenas exceções de domínio.

A separação de PaymentService (existente) e StripeService (este) segue o
princípio de responsabilidade única: PaymentService orquestra o fluxo de
negócio geral; StripeService lida exclusivamente com operações Stripe.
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


# ---------------------------------------------------------------------------
# Protocolo (interface) para o cliente Stripe — testável via mock
# ---------------------------------------------------------------------------


class StripeClient(Protocol):
    """Contrato que o StripeAdapter concreto e os mocks de teste devem satisfazer."""

    async def create_payment_intent(
        self,
        amount_cents: int,
        currency: str,
        metadata: Dict[str, str],
    ) -> Dict[str, Any]: ...

    async def cancel_payment_intent(self, stripe_id: str) -> None: ...

    async def create_refund(
        self,
        stripe_id: str,
        amount_cents: int | None = None,
    ) -> Dict[str, Any]: ...

    def verify_webhook(self, payload: bytes, signature: str) -> Dict[str, Any]: ...


# ---------------------------------------------------------------------------
# DTO de resultado do reembolso (sem acoplamento ao Stripe SDK)
# ---------------------------------------------------------------------------


class RefundResult:
    """Dados do reembolso retornados pelo Stripe."""

    def __init__(self, refund_id: str, status: str, amount_cents: int) -> None:
        self.refund_id = refund_id
        self.status = status
        self.amount_cents = amount_cents

    def __repr__(self) -> str:
        return f"RefundResult(id='{self.refund_id}', status='{self.status}')"


# ---------------------------------------------------------------------------
# StripeService
# ---------------------------------------------------------------------------


class StripeService:
    """Orquestra as operações Stripe alinhadas com o domínio de pagamento.

    Args:
        payment_repo: Repositório de pagamentos.
        order_repo: Repositório de pedidos.
        stripe_client: Adapter Stripe (real ou mock de teste).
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

    # ------------------------------------------------------------------
    # create_payment_intent
    # ------------------------------------------------------------------

    async def create_payment_intent(
        self,
        order_id: str,
        amount_cents: Optional[int] = None,
    ) -> tuple[Payment, str]:
        """Cria PaymentIntent no Stripe e persiste registro de pagamento.

        Se amount_cents não for fornecido, usa o total do pedido.
        Idempotente: se já houver pagamento ativo para o pedido, retorna erro.

        Args:
            order_id: ID do pedido a ser pago.
            amount_cents: Valor em centavos (opcional — usa total do pedido).

        Returns:
            Tupla (Payment persistido, client_secret para o frontend).

        Raises:
            OrderNotFoundError: Pedido não encontrado.
            ValueError: Já existe pagamento ativo para o pedido.
        """
        order = await self._order_repo.find_by_id(order_id)
        if order is None:
            raise OrderNotFoundError(order_id)

        # Idempotência: bloqueia criação de segundo pagamento ativo
        existing = await self._payment_repo.find_by_order_id(order_id)
        if existing is not None and existing.status not in (
            PaymentStatus.FAILED,
            PaymentStatus.CANCELLED,
        ):
            raise ValueError(
                f"Pedido '{order_id}' já possui pagamento ativo com id '{existing.id}'."
            )

        value_cents = amount_cents if amount_cents is not None else order.total.amount_cents

        logger.info(
            "stripe_service.creating_payment_intent",
            extra={"order_id": order_id, "amount_cents": value_cents},
        )

        stripe_response = await self._stripe.create_payment_intent(
            amount_cents=value_cents,
            currency="brl",
            metadata={"order_id": order_id, "customer_id": order.customer_id},
        )

        payment = Payment.create(
            order_id=order_id,
            stripe_id=stripe_response["id"],
            valor_cents=value_cents,
            metadata={"stripe_status": stripe_response.get("status")},
        )
        persisted = await self._payment_repo.create(payment)

        logger.info(
            "stripe_service.payment_intent_created",
            extra={"payment_id": persisted.id},
        )
        return persisted, stripe_response["client_secret"]

    # ------------------------------------------------------------------
    # confirm_payment
    # ------------------------------------------------------------------

    async def confirm_payment(
        self, payment_id: str, stripe_charge_id: str
    ) -> Payment:
        """Confirma pagamento após receber charge_id do Stripe.

        Usado quando o frontend confirma o pagamento e o backend precisa
        registrar o charge_id para rastreabilidade antes do webhook chegar.

        Args:
            payment_id: UUID interno do pagamento.
            stripe_charge_id: Charge ID do Stripe (ch_xxx).

        Returns:
            Payment atualizado com status COMPLETED.

        Raises:
            PaymentNotFoundError: Pagamento não encontrado.
            PaymentAlreadyProcessedError: Pagamento já concluído.
        """
        payment = await self._payment_repo.find_by_id(payment_id)
        if payment is None:
            raise PaymentNotFoundError(payment_id)

        payment.mark_completed(
            metadata={"confirmed_via": "api"},
            stripe_charge_id=stripe_charge_id,
        )
        updated = await self._payment_repo.update(payment)

        # Confirma o pedido vinculado
        await self._confirm_order_if_pending(payment.order_id, payment.id)

        logger.info(
            "stripe_service.payment_confirmed",
            extra={"payment_id": payment_id},
        )
        return updated

    # ------------------------------------------------------------------
    # handle_webhook
    # ------------------------------------------------------------------

    async def handle_webhook(self, payload: bytes, signature: str) -> bool:
        """Processa evento do webhook Stripe com HMAC validation e idempotency.

        A idempotência é garantida por stripe_event_id: se o evento já foi
        processado, retorna True imediatamente sem reprocessar.

        Eventos tratados:
            payment_intent.succeeded → COMPLETED + confirma pedido
            payment_intent.payment_failed → FAILED
            payment_intent.canceled → CANCELLED

        Args:
            payload: Body raw da requisição HTTP (bytes).
            signature: Valor do header 'Stripe-Signature'.

        Returns:
            True se o evento foi processado (ou já estava processado),
            False se o tipo de evento não é tratado.

        Raises:
            ValueError: Assinatura HMAC inválida.
        """
        try:
            event = self._stripe.verify_webhook(payload, signature)
        except Exception as exc:
            logger.warning(
                "stripe_service.webhook_invalid_signature",
                extra={"error": str(exc)},
            )
            raise ValueError(f"Assinatura do webhook Stripe inválida: {exc}")

        event_id: str = event.get("id", "")
        event_type: str = event.get("type", "")
        intent_data: Dict[str, Any] = event.get("data", {}).get("object", {})
        stripe_id: str = intent_data.get("id", "")

        logger.info(
            "stripe_service.webhook_received",
            extra={"event_type": event_type, "event_id": event_id},
        )

        # Idempotência por stripe_event_id
        if await self.is_event_processed(event_id):
            logger.info(
                "stripe_service.webhook_idempotent_skip",
                extra={"event_id": event_id},
            )
            return True

        # Busca o pagamento pelo PaymentIntent ID
        payment = await self._payment_repo.find_by_stripe_id(stripe_id)
        if payment is None:
            logger.warning(
                "stripe_service.webhook_payment_not_found",
                extra={"stripe_id": stripe_id, "event_type": event_type},
            )
            return False

        if event_type == "payment_intent.succeeded":
            await self._handle_payment_succeeded(payment, intent_data, event_id)
        elif event_type == "payment_intent.payment_failed":
            failure_reason = (
                intent_data.get("last_payment_error", {}).get("message")
            )
            payment.mark_failed(reason=failure_reason, stripe_event_id=event_id)
            await self._payment_repo.update(payment)
            logger.info(
                "stripe_service.payment_failed",
                extra={"payment_id": payment.id},
            )
        elif event_type == "payment_intent.canceled":
            payment.cancel(stripe_event_id=event_id)
            await self._payment_repo.update(payment)
            logger.info(
                "stripe_service.payment_cancelled",
                extra={"payment_id": payment.id},
            )
        else:
            logger.debug(
                "stripe_service.webhook_ignored",
                extra={"event_type": event_type},
            )
            return False

        return True

    async def is_event_processed(self, event_id: str) -> bool:
        """Verifica se um evento Stripe já foi processado (idempotência).

        Busca nos metadados de pagamentos pelo stripe_event_id armazenado
        durante o processamento anterior do mesmo evento.

        Args:
            event_id: Stripe Event ID (evt_xxx).

        Returns:
            True se o evento já foi processado, False caso contrário.
        """
        payment = await self._payment_repo.find_by_stripe_event_id(event_id)
        return payment is not None

    # ------------------------------------------------------------------
    # refund_payment
    # ------------------------------------------------------------------

    async def refund_payment(
        self,
        payment_id: str,
        amount_cents: Optional[int] = None,
    ) -> RefundResult:
        """Processa reembolso via Stripe e marca pagamento como REFUNDED.

        Args:
            payment_id: UUID interno do pagamento.
            amount_cents: Valor parcial em centavos. None = reembolso total.

        Returns:
            RefundResult com dados do reembolso criado no Stripe.

        Raises:
            PaymentNotFoundError: Pagamento não encontrado.
            ValueError: Pagamento não está no status COMPLETED (não reembolsável).
        """
        payment = await self._payment_repo.find_by_id(payment_id)
        if payment is None:
            raise PaymentNotFoundError(payment_id)

        # Validação de domínio — refund() lança ValueError se não for COMPLETED
        payment.refund()

        refund_data = await self._stripe.create_refund(
            stripe_id=payment.stripe_id,
            amount_cents=amount_cents,
        )

        payment.metadata["refund_id"] = refund_data["id"]
        payment.metadata["refund_status"] = refund_data["status"]
        payment.metadata["refund_amount_cents"] = refund_data["amount"]
        await self._payment_repo.update(payment)

        logger.info(
            "stripe_service.payment_refunded",
            extra={"payment_id": payment_id, "refund_id": refund_data["id"]},
        )
        return RefundResult(
            refund_id=refund_data["id"],
            status=refund_data["status"],
            amount_cents=refund_data["amount"],
        )

    # ------------------------------------------------------------------
    # Helpers privados
    # ------------------------------------------------------------------

    async def _handle_payment_succeeded(
        self,
        payment: Payment,
        intent_data: Dict[str, Any],
        event_id: str,
    ) -> None:
        """Marca pagamento como COMPLETED e confirma o pedido vinculado."""
        if payment.status == PaymentStatus.COMPLETED:
            logger.info(
                "stripe_service.payment_already_completed",
                extra={"payment_id": payment.id},
            )
            return

        charge_id = intent_data.get("latest_charge") or None
        payment.mark_completed(
            metadata={"payment_method_types": intent_data.get("payment_method_types")},
            stripe_charge_id=charge_id,
            stripe_event_id=event_id,
        )
        await self._payment_repo.update(payment)

        await self._confirm_order_if_pending(payment.order_id, payment.id)

    async def _confirm_order_if_pending(
        self, order_id: str, payment_id: str
    ) -> None:
        """Confirma pedido se ainda estiver PENDING."""
        order = await self._order_repo.find_by_id(order_id)
        if order and order.status == OrderStatus.PENDING:
            order.confirm()
            await self._order_repo.update(order)
            logger.info(
                "stripe_service.order_confirmed_after_payment",
                extra={"order_id": order_id, "payment_id": payment_id},
            )
