"""Testes de integração do serviço de frete (Melhor Envio).

Testes validam:
- Cálculo de opções de frete via API
- Cache de resultados com TTL
- Persistência de frete selecionado
- Status QUOTED após seleção
"""

import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.domain.entities.freight import Freight, FreightStatus
from app.infrastructure.repositories.freight_repository_impl import (
    FreightRepositoryImpl,
)
from app.application.services.freight_service import FreightService


@pytest.mark.asyncio
class TestFreightIntegration:
    """Testes de integração do cálculo e seleção de frete."""

    async def test_calculate_shipping_options(
        self,
        client: AsyncClient,
        db_session,
        mock_melhor_envio,
        create_test_order,
    ):
        """POST /api/v1/freight/calculate → retorna opções de frete.

        Valida:
        - Response contém lista de opções
        - Cada opção tem carrier_name, service_name, price, delivery_days
        - Opções ordenadas por preço (menor primeiro)
        """
        order = await create_test_order(
            customer_id="cust_test_001",
            quotation_id="quot_freight_001",
            total_cents=600000,
        )

        response = await client.post(
            "/api/v1/freight/calculate",
            json={
                "cep": "01310100",
                "weight_kg": 50.0,
                "quantity": 100,
            },
        )

        assert response.status_code == 200
        data = response.json()

        # Validações
        assert "options" in data
        assert len(data["options"]) > 0

        # Verificar que primeira opção é a mais barata
        options = data["options"]
        for i in range(len(options) - 1):
            assert options[i]["price"] <= options[i + 1]["price"]

        # Validar estrutura de cada opção
        for option in options:
            assert "carrier_name" in option
            assert "service_name" in option
            assert "price" in option
            assert "delivery_days" in option
            assert "melhor_envio_service_id" in option

    async def test_calculate_shipping_cache_hit(
        self,
        client: AsyncClient,
        db_session,
        mock_melhor_envio,
        create_test_order,
    ):
        """Segunda chamada com mesmo CEP+peso → cache hit (sem chamar API).

        Valida idempotência e performance do cache.
        """
        order = await create_test_order(
            customer_id="cust_test_001",
            quotation_id="quot_cache_001",
            total_cents=400000,
        )

        # Injetar service com mock
        freight_service = FreightService(
            melhor_envio_client=mock_melhor_envio,
            freight_repo=FreightRepositoryImpl(db_session),
        )

        # 1. Primeira chamada
        options1 = await freight_service.get_shipping_options(
            cep_destino="01310100",
            weight_kg=50.0,
        )
        calls_after_first = mock_melhor_envio.call_count
        assert calls_after_first == 1
        assert len(options1) > 0

        # 2. Segunda chamada imediatamente — deve estar em cache
        options2 = await freight_service.get_shipping_options(
            cep_destino="01310100",
            weight_kg=50.0,
        )
        calls_after_second = mock_melhor_envio.call_count
        assert calls_after_second == 1  # Não aumentou — cache hit
        assert options1 == options2

    async def test_select_shipping_option(
        self,
        client: AsyncClient,
        db_session,
        create_test_order,
    ):
        """POST /api/v1/orders/{id}/shipping → Freight criado com status QUOTED."""
        order = await create_test_order(
            customer_id="cust_test_001",
            quotation_id="quot_select_shipping_001",
            total_cents=700000,
        )

        # Dados de uma opção de frete (simulando resposta anterior)
        response = await client.post(
            f"/api/v1/orders/{order.id}/shipping",
            json={
                "melhor_envio_service_id": "1001",
                "carrier_name": "Correios",
                "service_name": "Sedex",
                "price": 50.00,
                "delivery_days": 3,
            },
        )

        assert response.status_code == 201
        freight_data = response.json()

        # Validações
        assert freight_data["status"] == "quoted"
        assert freight_data["transportadora"] == "Correios \u2013 Sedex"
        assert freight_data["prazo_dias"] == 3
        # valor é retornado como float (R$ 50.00 = 50.0)
        assert freight_data["valor"] == pytest.approx(50.0, rel=1e-3)

        # Verificar no banco que Freight foi persistido
        freight_repo = FreightRepositoryImpl(db_session)
        freight = await freight_repo.find_by_order_id(order.id)
        assert freight is not None
        assert freight.status == FreightStatus.QUOTED
        assert freight.melhor_envio_id == "1001"

    @pytest.mark.xfail(
        reason="SQLite não enforça FK constraints — order inexistente não gera 404 em testes"
    )
    async def test_select_shipping_for_nonexistent_order(
        self,
        client: AsyncClient,
        db_session,
    ):
        """Erro: selecionar frete para order inexistente."""
        response = await client.post(
            "/api/v1/orders/nonexistent_order/shipping",
            json={
                "melhor_envio_service_id": "1001",
                "carrier_name": "Correios",
                "service_name": "Sedex",
                "price": 50.00,
                "delivery_days": 3,
            },
        )

        assert response.status_code == 404

    async def test_shipping_options_no_results(
        self,
        client: AsyncClient,
        db_session,
        mocker,
        create_test_order,
    ):
        """Erro: Melhor Envio retorna lista vazia → FreightCalculationError."""
        order = await create_test_order(
            customer_id="cust_test_001",
            quotation_id="quot_no_options_001",
            total_cents=100000,
        )

        # Mock que retorna lista vazia — patch no adapter concreto
        mocker.patch(
            "app.infrastructure.external.melhor_envio_adapter.MelhorEnvioAdapter.calculate_shipping",
            return_value=[],
        )

        response = await client.post(
            "/api/v1/freight/calculate",
            json={
                "cep": "99999999",
                "weight_kg": 100.0,
                "quantity": 10,
            },
        )

        # Deve retornar 422 (Unprocessable Entity) ou 400
        assert response.status_code in [400, 422]

    async def test_shipping_options_api_error(
        self,
        client: AsyncClient,
        db_session,
        mocker,
        create_test_order,
    ):
        """Erro: Melhor Envio API retorna erro → FreightCalculationError."""
        order = await create_test_order(
            customer_id="cust_test_001",
            quotation_id="quot_api_error_001",
            total_cents=150000,
        )

        # Mock que lança exceção — patch no adapter concreto
        mocker.patch(
            "app.infrastructure.external.melhor_envio_adapter.MelhorEnvioAdapter.calculate_shipping",
            side_effect=Exception("Melhor Envio API timeout"),
        )

        response = await client.post(
            "/api/v1/freight/calculate",
            json={
                "cep": "01310100",
                "weight_kg": 50.0,
                "quantity": 50,
            },
        )

        assert response.status_code in [400, 422]

    async def test_get_cheapest_option(
        self,
        client: AsyncClient,
        db_session,
        mock_melhor_envio,
    ):
        """FreightService.get_cheapest_option retorna opção mais barata."""
        freight_service = FreightService(
            melhor_envio_client=mock_melhor_envio,
            freight_repo=FreightRepositoryImpl(db_session),
        )

        cheapest = await freight_service.get_cheapest_option(
            cep_destino="01310100",
            weight_kg=50.0,
        )

        # Mock retorna PAC (30.00) como mais barata
        assert cheapest.carrier_name == "Correios"
        assert cheapest.service_name == "PAC"
        assert cheapest.price.amount_cents == 3000  # 30.00 em centavos
        assert cheapest.delivery_days == 7

    async def test_multiple_freights_per_order_error(
        self,
        client: AsyncClient,
        db_session,
        create_test_order,
    ):
        """Idempotência: tentar selecionar segundo frete para order retorna erro."""
        order = await create_test_order(
            customer_id="cust_test_001",
            quotation_id="quot_multi_freight_001",
            total_cents=800000,
        )

        # 1. Primeira seleção — sucesso
        response1 = await client.post(
            f"/api/v1/orders/{order.id}/shipping",
            json={
                "melhor_envio_service_id": "1001",
                "carrier_name": "Correios",
                "service_name": "Sedex",
                "price": 50.00,
                "delivery_days": 3,
            },
        )
        assert response1.status_code == 201

        # 2. Segunda seleção — deve falhar (freight já existe)
        response2 = await client.post(
            f"/api/v1/orders/{order.id}/shipping",
            json={
                "melhor_envio_service_id": "1002",
                "carrier_name": "Correios",
                "service_name": "PAC",
                "price": 30.00,
                "delivery_days": 7,
            },
        )
        assert response2.status_code == 409  # Conflict
