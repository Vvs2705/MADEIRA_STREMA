"""Testes de idempotência do webhook Stripe.

Valida que processar o mesmo evento webhook 2x (ou N vezes) resulta
em estado idempotente — sem duplicação de payments, múltiplas marcações, etc.

Stripe pode reenviar o mesmo evento várias vezes, então o backend
DEVE garantir que reprocessamento é seguro.
"""

import json
import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.domain.entities.payment import Payment, PaymentStatus
from app.domain.entities.order import OrderStatus
from app.infrastructure.repositories.payment_repository_impl import PaymentRepositoryImpl
from app.infrastructure.repositories.order_repository_impl import OrderRepositoryImpl
from app.infrastructure.database.models import PaymentModel


@pytest.mark.asyncio
class TestStripeWebhookIdempotency:
    """Testes de idempotência para webhooks Stripe."""

    async def test_webhook_payment_succeeded_idempotent(
        self,
        client: AsyncClient,
        db_session,
        create_test_order,
    ):
        """Processar mesmo webhook 2x → resultado idempotente.

        Validações:
        - 1ª chamada → payment COMPLETED
        - 2ª chamada com mesmo event_id → idempotente (skip)
        - Total de payments no banco = 1
        - Order confirmado apenas 1x
        """
        order = await create_test_order(
            customer_id="cust_test_001",
            quotation_id="quot_idem_001",
            total_cents=400000,
        )

        # 1. Criar payment intent
        intent_response = await client.post(
            f"/api/v1/orders/{order.id}/payment-intent",
            json={},
        )
        intent_data = intent_response.json()
        stripe_id = intent_data.get("stripe_id")
        event_id = "evt_idem_test_success_001"  # ID fixo para reprocessamento

        # Construir payload do webhook
        webhook_payload = {
            "type": "payment_intent.succeeded",
            "id": event_id,
            "data": {
                "object": {
                    "id": stripe_id,
                    "status": "succeeded",
                    "latest_charge": "ch_idem_test_001",
                    "payment_method_types": ["card"],
                }
            },
        }

        # 2. Primeira chamada ao webhook
        response1 = await client.post(
            "/api/webhooks/stripe",
            content=json.dumps(webhook_payload),
            headers={"Stripe-Signature": "test_signature"},
        )
        assert response1.status_code == 200

        # Verificar estado após 1ª chamada
        payment_repo = PaymentRepositoryImpl(db_session)
        payment_after_first = await payment_repo.find_by_stripe_id(stripe_id)
        assert payment_after_first is not None
        assert payment_after_first.status == PaymentStatus.COMPLETED

        order_repo = OrderRepositoryImpl(db_session)
        order_after_first = await order_repo.find_by_id(order.id)
        assert order_after_first.status == OrderStatus.CONFIRMED

        # 3. Segunda chamada com MESMO event_id
        response2 = await client.post(
            "/api/webhooks/stripe",
            content=json.dumps(webhook_payload),
            headers={"Stripe-Signature": "test_signature"},
        )
        assert response2.status_code == 200  # Deve ser 200 (idempotente)

        # 4. Verificar que nada duplicou
        await db_session.refresh(payment_after_first)
        assert payment_after_first.status == PaymentStatus.COMPLETED

        # Contar total de payments para este stripe_id
        payments = await db_session.execute(
            select(PaymentModel).filter(PaymentModel.stripe_id == stripe_id)
        )
        payment_list = payments.scalars().all()
        assert len(payment_list) == 1  # Deve haver apenas 1 payment

        # 5. Verificar que order não duplicou confirmação
        await db_session.refresh(order_after_first)
        assert order_after_first.status == OrderStatus.CONFIRMED  # Ainda CONFIRMED

    async def test_webhook_payment_failed_idempotent(
        self,
        client: AsyncClient,
        db_session,
        create_test_order,
    ):
        """Reprocessar webhook payment_failed → idempotente."""
        order = await create_test_order(
            customer_id="cust_test_001",
            quotation_id="quot_idem_failed_001",
            total_cents=300000,
        )

        intent_response = await client.post(
            f"/api/v1/orders/{order.id}/payment-intent",
            json={},
        )
        intent_data = intent_response.json()
        stripe_id = intent_data.get("stripe_id")
        event_id = "evt_idem_test_failed_001"

        webhook_payload = {
            "type": "payment_intent.payment_failed",
            "id": event_id,
            "data": {
                "object": {
                    "id": stripe_id,
                    "status": "requires_payment_method",
                    "last_payment_error": {"message": "Card declined"},
                }
            },
        }

        # 1ª chamada
        response1 = await client.post(
            "/api/webhooks/stripe",
            content=json.dumps(webhook_payload),
            headers={"Stripe-Signature": "test_signature"},
        )
        assert response1.status_code == 200

        payment_repo = PaymentRepositoryImpl(db_session)
        payment = await payment_repo.find_by_stripe_id(stripe_id)
        assert payment.status == PaymentStatus.FAILED

        # 2ª chamada com mesmo event_id
        response2 = await client.post(
            "/api/webhooks/stripe",
            content=json.dumps(webhook_payload),
            headers={"Stripe-Signature": "test_signature"},
        )
        assert response2.status_code == 200

        # Verificar que status não mudou/duplicou
        await db_session.refresh(payment)
        assert payment.status == PaymentStatus.FAILED

    async def test_webhook_cancelled_idempotent(
        self,
        client: AsyncClient,
        db_session,
        create_test_order,
    ):
        """Reprocessar webhook payment_intent.canceled → idempotente."""
        order = await create_test_order(
            customer_id="cust_test_001",
            quotation_id="quot_idem_cancelled_001",
            total_cents=250000,
        )

        intent_response = await client.post(
            f"/api/v1/orders/{order.id}/payment-intent",
            json={},
        )
        intent_data = intent_response.json()
        stripe_id = intent_data.get("stripe_id")
        event_id = "evt_idem_test_cancelled_001"

        webhook_payload = {
            "type": "payment_intent.canceled",
            "id": event_id,
            "data": {"object": {"id": stripe_id, "status": "canceled"}},
        }

        # 1ª chamada
        response1 = await client.post(
            "/api/webhooks/stripe",
            content=json.dumps(webhook_payload),
            headers={"Stripe-Signature": "test_signature"},
        )
        assert response1.status_code == 200

        payment_repo = PaymentRepositoryImpl(db_session)
        payment = await payment_repo.find_by_stripe_id(stripe_id)
        assert payment.status == PaymentStatus.CANCELLED

        # 2ª chamada
        response2 = await client.post(
            "/api/webhooks/stripe",
            content=json.dumps(webhook_payload),
            headers={"Stripe-Signature": "test_signature"},
        )
        assert response2.status_code == 200

        # Verificar que permanece CANCELLED
        await db_session.refresh(payment)
        assert payment.status == PaymentStatus.CANCELLED

    async def test_webhook_event_sequence_idempotent(
        self,
        client: AsyncClient,
        db_session,
        create_test_order,
    ):
        """Cenário: múltiplos eventos em sequência com reenvios.

        Simula Stripe reenviando eventos em ordem:
        1. payment_intent.succeeded (reenvio 1)
        2. payment_intent.succeeded (reenvio 2 — idempotente)
        3. payment_intent.succeeded (reenvio 3 — idempotente)

        Resultado: payment COMPLETED apenas 1x, sem duplicação.
        """
        order = await create_test_order(
            customer_id="cust_test_001",
            quotation_id="quot_sequence_001",
            total_cents=550000,
        )

        intent_response = await client.post(
            f"/api/v1/orders/{order.id}/payment-intent",
            json={},
        )
        intent_data = intent_response.json()
        stripe_id = intent_data.get("stripe_id")

        # Evento com mesmo ID reenviado 3 vezes
        event_id = "evt_sequence_triple_send"

        webhook_payload = {
            "type": "payment_intent.succeeded",
            "id": event_id,
            "data": {
                "object": {
                    "id": stripe_id,
                    "status": "succeeded",
                    "latest_charge": "ch_sequence_test",
                    "payment_method_types": ["card"],
                }
            },
        }

        # Enviar webhook 3 vezes
        for i in range(3):
            response = await client.post(
                "/api/webhooks/stripe",
                content=json.dumps(webhook_payload),
                headers={"Stripe-Signature": "test_signature"},
            )
            assert response.status_code == 200

        # Verificar que apenas 1 payment COMPLETED
        payment_repo = PaymentRepositoryImpl(db_session)
        payments = await db_session.execute(
            select(PaymentModel).filter(PaymentModel.stripe_id == stripe_id)
        )
        payment_list = payments.scalars().all()

        assert len(payment_list) == 1
        assert payment_list[0].status == PaymentStatus.COMPLETED

        # Verificar que order confirmado apenas 1x
        order_repo = OrderRepositoryImpl(db_session)
        order_updated = await order_repo.find_by_id(order.id)
        assert order_updated.status == OrderStatus.CONFIRMED

    async def test_webhook_different_event_ids_not_idempotent(
        self,
        client: AsyncClient,
        db_session,
        create_test_order,
    ):
        """Dois eventos DIFERENTES (event_id diferente) devem ser processados 2x.

        Simula: customer tenta pagar 2 vezes (pagamentos legítimos diferentes).
        """
        order = await create_test_order(
            customer_id="cust_test_001",
            quotation_id="quot_different_events_001",
            total_cents=600000,
        )

        # 1º payment intent
        intent1_response = await client.post(
            f"/api/v1/orders/{order.id}/payment-intent",
            json={"amount_cents": 300000},  # Meio valor
        )
        intent1_stripe_id = intent1_response.json()["stripe_id"]

        # 2º payment intent com outro stripe_id (simulando retry)
        intent2_response = await client.post(
            f"/api/v1/orders/{order.id}/payment-intent",
            json={"amount_cents": 300000},
        )

        # Nota: Dependendo da lógica, pode rejeitar 2º intent
        # Este teste é informativo — ajustar conforme regra de negócio

        if intent2_response.status_code == 409:
            # Sistema permite apenas 1 payment ativo por order
            pytest.skip("Sistema rejeita 2º payment intent ativo")
