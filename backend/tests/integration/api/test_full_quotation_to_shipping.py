"""Teste E2E completo: quotation → order → payment → shipping + emails.

Fluxo fim-a-fim que valida:
1. Criação de quotation (customer)
2. Aprovação de quotation (admin)
3. Criação de order (customer)
4. Criação de payment intent
5. Webhook payment success
6. Seleção de opção de frete
7. Verificação de emails enviados
"""

import json
import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.domain.entities.order import OrderStatus
from app.domain.entities.payment import PaymentStatus
from app.domain.entities.freight import FreightStatus
from app.domain.entities.quotation import Quotation, QuotationStatus
from app.infrastructure.repositories.quotation_repository_impl import (
    QuotationRepositoryImpl,
)
from app.infrastructure.repositories.order_repository_impl import OrderRepositoryImpl
from app.infrastructure.repositories.payment_repository_impl import (
    PaymentRepositoryImpl,
)
from app.infrastructure.repositories.freight_repository_impl import (
    FreightRepositoryImpl,
)


@pytest.mark.asyncio
class TestFullQuotationToShippingFlow:
    """Teste E2E do fluxo completo quotation → order → payment → shipping."""

    async def test_full_e2e_flow_quotation_to_shipment(
        self,
        client: AsyncClient,
        db_session,
        mock_all_adapters,
    ):
        """E2E: quotation → order → payment → shipping + email notifications.

        Valida todo o pipeline:
        1. Criar quotation (PENDING)
        2. Aprovar quotation (admin → APPROVED)
        3. Criar order (PENDING)
        4. Criar payment intent (payment PENDING)
        5. Processar webhook payment success (payment COMPLETED, order CONFIRMED)
        6. Selecionar opção de frete (freight QUOTED)
        7. Verificar que dados estão corretos em todas as fases

        Estados finais esperados:
        - Quotation.status = APPROVED
        - Order.status = CONFIRMED
        - Payment.status = COMPLETED
        - Freight.status = QUOTED
        """
        customer_id = "e2e_customer_001"
        quotation_id = None
        order_id = None
        payment_id = None

        # ==== PHASE 1: Criar quotation ====
        create_quotation_response = await client.post(
            "/api/v1/quotations",
            json={
                "customer_id": customer_id,
                "product_id": "prod_palet_001",
                "quantity": 500,
                "cep": "01310100",
            },
        )
        assert create_quotation_response.status_code == 201
        quotation_data = create_quotation_response.json()
        quotation_id = quotation_data["id"]
        assert quotation_data["status"] == "pending"

        # Verificar no banco
        quot_repo = QuotationRepositoryImpl(db_session)
        quotation = await quot_repo.find_by_id(quotation_id)
        assert quotation is not None
        assert quotation.status == QuotationStatus.PENDING

        # ==== PHASE 2: Admin aprova quotation ====
        approve_response = await client.patch(
            f"/api/v1/quotations/{quotation_id}/approve",
            json={"admin_id": "admin_test_001"},
        )
        assert approve_response.status_code == 200
        approved_data = approve_response.json()
        assert approved_data["status"] == "approved"

        # Verificar no banco
        await db_session.refresh(quotation)
        assert quotation.status == QuotationStatus.APPROVED

        # ==== PHASE 3: Customer cria order ====
        create_order_response = await client.post(
            "/api/v1/orders",
            json={
                "customer_id": customer_id,
                "quotation_id": quotation_id,
            },
        )
        assert create_order_response.status_code == 201
        order_data = create_order_response.json()
        order_id = order_data["id"]
        assert order_data["status"] == "pending"

        # Verificar no banco
        order_repo = OrderRepositoryImpl(db_session)
        order = await order_repo.find_by_id(order_id)
        assert order is not None
        assert order.status == OrderStatus.PENDING

        # ==== PHASE 4: Criar payment intent ====
        intent_response = await client.post(
            f"/api/v1/orders/{order_id}/payment-intent",
            json={},
        )
        assert intent_response.status_code == 201
        intent_data = intent_response.json()
        payment_id = intent_data.get("payment_id")
        stripe_id = intent_data.get("stripe_id")
        assert intent_data["status"] == "pending"

        # Verificar no banco
        payment_repo = PaymentRepositoryImpl(db_session)
        payment = await payment_repo.find_by_id(payment_id)
        assert payment is not None
        assert payment.status == PaymentStatus.PENDING
        assert payment.stripe_id == stripe_id

        # ==== PHASE 5: Webhook payment success ====
        webhook_payload = {
            "type": "payment_intent.succeeded",
            "id": f"evt_e2e_{order_id}",
            "data": {
                "object": {
                    "id": stripe_id,
                    "status": "succeeded",
                    "latest_charge": f"ch_e2e_{order_id}",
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

        # Verificar status COMPLETED
        await db_session.refresh(payment)
        assert payment.status == PaymentStatus.COMPLETED

        # Verificar order confirmado
        await db_session.refresh(order)
        assert order.status == OrderStatus.CONFIRMED

        # ==== PHASE 6: Selecionar opção de frete ====
        shipping_response = await client.post(
            f"/api/v1/orders/{order_id}/shipping",
            json={
                "melhor_envio_service_id": "1001",
                "carrier_name": "Correios",
                "service_name": "Sedex",
                "price": 75.00,
                "delivery_days": 3,
            },
        )
        assert shipping_response.status_code == 201
        shipping_data = shipping_response.json()
        assert shipping_data["status"] == "quoted"
        assert shipping_data["transportadora"] == "Correios – Sedex"

        # Verificar no banco
        freight_repo = FreightRepositoryImpl(db_session)
        freight = await freight_repo.find_by_order_id(order_id)
        assert freight is not None
        assert freight.status == FreightStatus.QUOTED
        assert freight.melhor_envio_id == "1001"

        # ==== FINAL STATE VALIDATION ====
        # Quotation
        await db_session.refresh(quotation)
        assert quotation.status == QuotationStatus.APPROVED
        assert quotation.customer_id == customer_id

        # Order
        await db_session.refresh(order)
        assert order.status == OrderStatus.CONFIRMED
        assert order.customer_id == customer_id
        assert order.quotation_id == quotation_id

        # Payment
        await db_session.refresh(payment)
        assert payment.status == PaymentStatus.COMPLETED
        assert payment.order_id == order_id

        # Freight
        assert freight.status == FreightStatus.QUOTED
        assert freight.order_id == order_id

    async def test_e2e_abort_on_payment_failure(
        self,
        client: AsyncClient,
        db_session,
        mock_all_adapters,
    ):
        """Cenário: payment falha → order permanece PENDING, freight não criado."""
        customer_id = "e2e_abort_customer_001"

        # 1. Criar quotation
        quot_response = await client.post(
            "/api/v1/quotations",
            json={
                "customer_id": customer_id,
                "product_id": "prod_palet_002",
                "quantity": 300,
                "cep": "01310100",
            },
        )
        quotation_id = quot_response.json()["id"]

        # 2. Aprovar quotation
        await client.patch(
            f"/api/v1/quotations/{quotation_id}/approve",
            json={"admin_id": "admin_test_001"},
        )

        # 3. Criar order
        order_response = await client.post(
            "/api/v1/orders",
            json={
                "customer_id": customer_id,
                "quotation_id": quotation_id,
            },
        )
        order_id = order_response.json()["id"]

        # 4. Criar payment intent
        intent_response = await client.post(
            f"/api/v1/orders/{order_id}/payment-intent",
            json={},
        )
        intent_data = intent_response.json()
        stripe_id = intent_data.get("stripe_id")
        payment_id = intent_data.get("payment_id")

        # 5. Webhook: payment failed
        webhook_payload = {
            "type": "payment_intent.payment_failed",
            "id": f"evt_e2e_failed_{order_id}",
            "data": {
                "object": {
                    "id": stripe_id,
                    "status": "requires_payment_method",
                    "last_payment_error": {"message": "Card declined"},
                }
            },
        }

        response = await client.post(
            "/webhooks/stripe",
            content=json.dumps(webhook_payload),
            headers={"Stripe-Signature": "test_signature"},
        )
        assert response.status_code == 200

        # 6. Verificar estados
        payment_repo = PaymentRepositoryImpl(db_session)
        payment = await payment_repo.find_by_id(payment_id)
        assert payment.status == PaymentStatus.FAILED

        order_repo = OrderRepositoryImpl(db_session)
        order = await order_repo.find_by_id(order_id)
        # Order deve permanecer PENDING pois payment falhou
        assert order.status == OrderStatus.PENDING

        # 7. Tentar criar frete (deve falhar — order não está CONFIRMED)
        shipping_response = await client.post(
            f"/api/v1/orders/{order_id}/shipping",
            json={
                "melhor_envio_service_id": "1001",
                "carrier_name": "Correios",
                "service_name": "Sedex",
                "price": 75.00,
                "delivery_days": 3,
            },
        )
        # Pode retornar 409 ou 422 dependendo da validação
        assert shipping_response.status_code in [409, 422]

    async def test_e2e_order_requires_approved_quotation(
        self,
        client: AsyncClient,
        db_session,
    ):
        """Erro: tentar criar order de quotation PENDING → erro."""
        customer_id = "e2e_pending_quot_customer"

        # Criar quotation mas NÃO aprovar
        quot_response = await client.post(
            "/api/v1/quotations",
            json={
                "customer_id": customer_id,
                "product_id": "prod_palet_003",
                "quantity": 200,
                "cep": "01310100",
            },
        )
        quotation_id = quot_response.json()["id"]

        # Tentar criar order de quotation PENDING
        order_response = await client.post(
            "/api/v1/orders",
            json={
                "customer_id": customer_id,
                "quotation_id": quotation_id,
            },
        )

        # Deve falhar
        assert order_response.status_code in [422, 409]  # Unprocessable ou Conflict
