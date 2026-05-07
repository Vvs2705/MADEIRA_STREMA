"""Testes de integração do fluxo completo de pagamento Stripe.

Testes E2E que validam:
- Criação de PaymentIntent
- Processamento de webhook
- Confirmação de pagamento
- Transição de status (order PENDING → CONFIRMED, payment PENDING → COMPLETED)
"""

import json
import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.domain.entities.payment import Payment, PaymentStatus
from app.domain.entities.order import OrderStatus
from app.infrastructure.repositories.payment_repository_impl import (
    PaymentRepositoryImpl,
)
from app.infrastructure.repositories.order_repository_impl import OrderRepositoryImpl
from app.application.services.stripe_service import StripeService


@pytest.mark.asyncio
class TestStripePaymentFlow:
    """Testes E2E do fluxo de pagamento via Stripe."""

    async def test_complete_stripe_payment_flow(
        self,
        client: AsyncClient,
        db_session,
        mock_stripe_adapter,
        create_test_order,
    ):
        """E2E: criar order → payment intent → webhook succeeded → confirmado.

        Valida:
        - Payment criado com status PENDING
        - Order ainda PENDING após payment intent
        - Webhook processa com sucesso
        - Order transiciona para CONFIRMED
        - Payment transiciona para COMPLETED
        """
        # 1. Setup: criar order de teste
        order = await create_test_order(
            customer_id="cust_e2e_001",
            quotation_id="quot_e2e_001",
            total_cents=500000,
        )

        # 2. Criar payment intent via endpoint
        payment_intent_response = await client.post(
            f"/api/v1/orders/{order.id}/payment-intent",
            json={},
        )
        assert payment_intent_response.status_code == 201
        intent_data = payment_intent_response.json()
        assert "client_secret" in intent_data
        assert intent_data["amount"] == 500000

        # 3. Buscar payment criado no banco
        payment_repo = PaymentRepositoryImpl(db_session)
        payments = await db_session.execute(
            select(Payment).filter(Payment.order_id == order.id)
        )
        payment = payments.scalars().first()
        assert payment is not None
        assert payment.status == PaymentStatus.PENDING
        assert payment.stripe_id.startswith("pi_test_")

        # 4. Simular webhook payment_intent.succeeded
        webhook_payload = {
            "type": "payment_intent.succeeded",
            "id": "evt_test_payment_success_001",
            "data": {
                "object": {
                    "id": payment.stripe_id,
                    "status": "succeeded",
                    "latest_charge": "ch_test_001",
                    "payment_method_types": ["card"],
                }
            },
        }

        webhook_response = await client.post(
            "/webhooks/stripe",
            content=json.dumps(webhook_payload),
            headers={"Stripe-Signature": "test_signature"},
        )
        assert webhook_response.status_code == 200

        # 5. Verificar que payment foi marcado como COMPLETED
        await db_session.refresh(payment)
        assert payment.status == PaymentStatus.COMPLETED
        assert payment.metadata.get("stripe_event_id") == "evt_test_payment_success_001"

        # 6. Verificar que order foi confirmado
        order_repo = OrderRepositoryImpl(db_session)
        order_updated = await order_repo.find_by_id(order.id)
        assert order_updated is not None
        assert order_updated.status == OrderStatus.CONFIRMED

    async def test_payment_intent_creation_missing_order(
        self, client: AsyncClient, db_session
    ):
        """Erro: criar payment intent para order inexistente."""
        response = await client.post(
            "/api/v1/orders/nonexistent_order_id/payment-intent",
            json={},
        )
        assert response.status_code == 404

    async def test_multiple_payment_intents_same_order_rejected(
        self,
        client: AsyncClient,
        db_session,
        create_test_order,
    ):
        """Idempotência: criar segundo payment intent para ordem com payment ativo retorna erro."""
        order = await create_test_order(
            customer_id="cust_multi_payment_001",
            quotation_id="quot_multi_payment_001",
            total_cents=300000,
        )

        # 1. Primeira chamada — sucesso
        response1 = await client.post(
            f"/api/v1/orders/{order.id}/payment-intent",
            json={},
        )
        assert response1.status_code == 201

        # 2. Segunda chamada — deve falhar (payment ativo existe)
        response2 = await client.post(
            f"/api/v1/orders/{order.id}/payment-intent",
            json={},
        )
        assert response2.status_code == 409  # Conflict: payment já existe

    async def test_payment_intent_with_custom_amount(
        self,
        client: AsyncClient,
        db_session,
        create_test_order,
    ):
        """Payment intent com amount customizado (partial payment)."""
        order = await create_test_order(
            customer_id="cust_partial_001",
            quotation_id="quot_partial_001",
            total_cents=500000,
        )

        # Criar payment intent com valor parcial
        response = await client.post(
            f"/api/v1/orders/{order.id}/payment-intent",
            json={"amount_cents": 250000},  # Metade do total
        )
        assert response.status_code == 201
        intent_data = response.json()
        assert intent_data["amount"] == 250000

    async def test_webhook_payment_failed_event(
        self,
        client: AsyncClient,
        db_session,
        create_test_order,
    ):
        """Webhook: payment_intent.payment_failed → Payment marcado como FAILED."""
        # 1. Setup
        order = await create_test_order(
            customer_id="cust_failed_001",
            quotation_id="quot_failed_001",
            total_cents=200000,
        )

        # 2. Criar payment intent
        intent_response = await client.post(
            f"/api/v1/orders/{order.id}/payment-intent",
            json={},
        )
        intent_data = intent_response.json()
        stripe_id = intent_data.get("stripe_id", "pi_test_200000")

        # 3. Simular webhook payment_intent.payment_failed
        webhook_payload = {
            "type": "payment_intent.payment_failed",
            "id": "evt_test_payment_failed_001",
            "data": {
                "object": {
                    "id": stripe_id,
                    "status": "requires_payment_method",
                    "last_payment_error": {
                        "message": "Your card was declined"
                    },
                }
            },
        }

        response = await client.post(
            "/webhooks/stripe",
            content=json.dumps(webhook_payload),
            headers={"Stripe-Signature": "test_signature"},
        )
        assert response.status_code == 200

        # 4. Verificar status FAILED
        payment_repo = PaymentRepositoryImpl(db_session)
        payment = await payment_repo.find_by_stripe_id(stripe_id)
        assert payment is not None
        assert payment.status == PaymentStatus.FAILED

    async def test_webhook_payment_cancelled_event(
        self,
        client: AsyncClient,
        db_session,
        create_test_order,
    ):
        """Webhook: payment_intent.canceled → Payment marcado como CANCELLED."""
        order = await create_test_order(
            customer_id="cust_cancel_001",
            quotation_id="quot_cancel_001",
            total_cents=150000,
        )

        intent_response = await client.post(
            f"/api/v1/orders/{order.id}/payment-intent",
            json={},
        )
        intent_data = intent_response.json()
        stripe_id = intent_data.get("stripe_id", "pi_test_150000")

        webhook_payload = {
            "type": "payment_intent.canceled",
            "id": "evt_test_cancelled_001",
            "data": {
                "object": {
                    "id": stripe_id,
                    "status": "canceled",
                }
            },
        }

        response = await client.post(
            "/webhooks/stripe",
            content=json.dumps(webhook_payload),
            headers={"Stripe-Signature": "test_signature"},
        )
        assert response.status_code == 200

        payment_repo = PaymentRepositoryImpl(db_session)
        payment = await payment_repo.find_by_stripe_id(stripe_id)
        assert payment is not None
        assert payment.status == PaymentStatus.CANCELLED
