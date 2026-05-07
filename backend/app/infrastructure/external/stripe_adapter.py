"""Adapter concreto para o Stripe SDK.

Isola o SDK do Stripe da camada de aplicação, implementando o protocolo
StripeClient definido em payment_service.py. Nunca deve ser importado
diretamente pela camada de domínio ou de aplicação — só pela infraestrutura
e pela injeção de dependência do FastAPI.
"""

import logging
from typing import Any, Dict

import stripe

from app.core.config import settings

logger = logging.getLogger(__name__)

# Configura o SDK do Stripe com o secret key da aplicação.
# api_version fixo para evitar breaking changes silenciosos ao atualizar o SDK.
stripe.api_key = settings.STRIPE_SECRET_KEY
stripe.api_version = settings.STRIPE_API_VERSION


class StripeAdapter:
    """Implementação concreta do protocolo StripeClient.

    Todas as chamadas ao SDK do Stripe passam por aqui. Em testes, esta
    classe é substituída por um mock que implementa o mesmo protocolo.
    """

    async def create_payment_intent(
        self,
        amount_cents: int,
        currency: str,
        metadata: Dict[str, str],
    ) -> Dict[str, Any]:
        """Cria PaymentIntent no Stripe.

        Args:
            amount_cents: Valor em centavos (Stripe sempre usa inteiros).
            currency: Código ISO da moeda (ex: 'brl').
            metadata: Metadados associados ao PaymentIntent.

        Returns:
            Dict com 'id' (pi_xxx) e 'client_secret' para o frontend.

        Raises:
            stripe.error.StripeError: Falha na comunicação com Stripe.
        """
        intent = stripe.PaymentIntent.create(
            amount=amount_cents,
            currency=currency,
            metadata=metadata,
            # payment_method_types=['card', 'boleto', 'pix'] pode ser habilitado
            # conforme onboarding do Stripe Brasil for concluído.
            automatic_payment_methods={"enabled": True},
        )
        logger.info(
            "stripe_payment_intent_created",
            extra={"stripe_id": intent.id},
        )
        return {"id": intent.id, "client_secret": intent.client_secret, "status": intent.status}

    async def cancel_payment_intent(self, stripe_id: str) -> None:
        """Cancela PaymentIntent no Stripe.

        Args:
            stripe_id: PaymentIntent ID (pi_xxx).

        Raises:
            stripe.error.StripeError: Falha na comunicação com Stripe.
        """
        stripe.PaymentIntent.cancel(stripe_id)
        logger.info("stripe_payment_intent_cancelled", extra={"stripe_id": stripe_id})

    async def create_refund(
        self,
        stripe_id: str,
        amount_cents: int | None = None,
    ) -> Dict[str, Any]:
        """Cria reembolso no Stripe.

        Args:
            stripe_id: PaymentIntent ID (pi_xxx) — o Stripe encontra o charge.
            amount_cents: Valor parcial a reembolsar. None = reembolso total.

        Returns:
            Dict com dados do refund criado.

        Raises:
            stripe.error.StripeError: Falha na comunicação com Stripe.
        """
        params: Dict[str, Any] = {"payment_intent": stripe_id}
        if amount_cents is not None:
            params["amount"] = amount_cents

        refund = stripe.Refund.create(**params)
        logger.info(
            "stripe_refund_created",
            extra={"stripe_id": stripe_id, "refund_id": refund.id},
        )
        return {"id": refund.id, "status": refund.status, "amount": refund.amount}

    def verify_webhook(self, payload: bytes, signature: str) -> Dict[str, Any]:
        """Valida assinatura HMAC do webhook e retorna evento decodificado.

        A validação é síncrona — o SDK do Stripe não oferece versão async.
        Usa o STRIPE_WEBHOOK_SECRET configurado no ambiente.

        Args:
            payload: Body raw da requisição HTTP (bytes).
            signature: Valor do header 'Stripe-Signature'.

        Returns:
            Dict com estrutura do evento Stripe (type, data.object, etc.).

        Raises:
            stripe.error.SignatureVerificationError: Assinatura inválida.
            ValueError: Payload mal-formado.
        """
        event = stripe.Webhook.construct_event(
            payload,
            signature,
            settings.STRIPE_WEBHOOK_SECRET,
        )
        return dict(event)
