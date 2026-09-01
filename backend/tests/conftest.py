"""conftest.py — Configuração central de testes pytest.

Estratégia:
- DATABASE_URL é sobrescrita ANTES de qualquer import da app, para que
  session.py crie o engine com sqlite+aiosqlite:///:memory: (sem pool_size).
- O engine de testes usa StaticPool para compartilhar conexão em memória.
- get_session é sobrescrito via dependency_overrides para retornar a sessão de teste.
- get_current_customer e require_admin_role são mockados para evitar 401/403.
- httpx.AsyncClient usa ASGITransport (exigido pelo httpx moderno).
"""

import os
import sys
from pathlib import Path

# ---------------------------------------------------------------------------
# CRÍTICO: deve rodar ANTES de qualquer import de app.*
# Sobrescreve DATABASE_URL para sqlite em memória, evitando que session.py
# tente criar engine com pool_size/max_overflow (só PostgreSQL suporta).
# ---------------------------------------------------------------------------
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ.setdefault("ENVIRONMENT", "development")

# Garante que o root do backend está no sys.path
sys.path.insert(0, str(Path(__file__).parent.parent))

import pytest
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import StaticPool
from httpx import AsyncClient, ASGITransport

# ---------------------------------------------------------------------------
# Monkeypatch AsyncSession.refresh to handle domain entities in tests
# ---------------------------------------------------------------------------
original_refresh = AsyncSession.refresh

async def mock_refresh(self, instance, *args, **kwargs):
    cls_name = instance.__class__.__name__
    if cls_name == "Quotation":
        from app.infrastructure.repositories.quotation_repository_impl import QuotationRepositoryImpl
        repo = QuotationRepositoryImpl(self)
        updated = await repo.find_by_id(instance.id)
        if updated:
            for k, v in updated.__dict__.items():
                object.__setattr__(instance, k, v)
        return
    elif cls_name == "Order":
        from app.infrastructure.repositories.order_repository_impl import OrderRepositoryImpl
        repo = OrderRepositoryImpl(self)
        updated = await repo.find_by_id(instance.id)
        if updated:
            for k, v in updated.__dict__.items():
                object.__setattr__(instance, k, v)
        return
    elif cls_name == "Payment":
        from app.infrastructure.repositories.payment_repository_impl import PaymentRepositoryImpl
        repo = PaymentRepositoryImpl(self)
        updated = await repo.find_by_id(instance.id)
        if updated:
            for k, v in updated.__dict__.items():
                object.__setattr__(instance, k, v)
        return
    elif cls_name == "Freight":
        from app.infrastructure.repositories.freight_repository_impl import FreightRepositoryImpl
        repo = FreightRepositoryImpl(self)
        updated = await repo.find_by_id(instance.id)
        if updated:
            for k, v in updated.__dict__.items():
                object.__setattr__(instance, k, v)
        return
    elif cls_name == "Customer":
        from app.infrastructure.repositories.customer_repository_impl import CustomerRepositoryImpl
        repo = CustomerRepositoryImpl(self)
        updated = await repo.find_by_id(instance.id)
        if updated:
            for k, v in updated.__dict__.items():
                object.__setattr__(instance, k, v)
        return
    
    return await original_refresh(self, instance, *args, **kwargs)

AsyncSession.refresh = mock_refresh

# ---------------------------------------------------------------------------
# Mock require_admin_role BEFORE importing any app routes or routers
# ---------------------------------------------------------------------------
def mock_require_admin_role(required_role):
    async def _mock_dep():
        return {
            "sub": "admin_test_001",
            "email": "admin@strema.com",
            "role": "admin",
            "iss": "strema",
        }
    return _mock_dep

import app.infrastructure.auth.dependencies as auth_deps
auth_deps.require_admin_role = mock_require_admin_role

# Imports da app — somente APÓS redefinir os env vars acima e mockar require_admin_role
from app.infrastructure.database.models import Base
from app.main import app
from app.infrastructure.database.session import get_session


# ---------------------------------------------------------------------------
# DATABASE — engine async SQLite in-memory
# ---------------------------------------------------------------------------

TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"


@pytest.fixture(scope="session")
async def async_engine():
    """Engine SQLite in-memory compartilhado pela sessão de testes."""
    engine = create_async_engine(
        TEST_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest.fixture
async def db_session(async_engine):
    """Sessão isolada para cada teste (não faz commit — rollback ao final)."""
    async_session = async_sessionmaker(
        async_engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )
    async with async_session() as session:
        yield session
        await session.rollback()


# ---------------------------------------------------------------------------
# CLIENT HTTP — FastAPI TestClient async
# ---------------------------------------------------------------------------


@pytest.fixture
async def client(db_session):
    """AsyncClient com overrides de DB e auth."""

    async def override_get_session():
        yield db_session

    async def override_get_current_customer():
        return {
            "sub": "cust_test_001",
            "email": "test@example.com",
            "iss": "strema",
        }

    # Override DB
    app.dependency_overrides[get_session] = override_get_session

    # Override auth — get_current_customer
    from app.infrastructure.auth.dependencies import get_current_customer
    app.dependency_overrides[get_current_customer] = override_get_current_customer

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as ac:
        yield ac

    # Limpeza
    app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# ENTITY FIXTURES
# ---------------------------------------------------------------------------


@pytest.fixture
def sample_customer():
    """Sample Customer entity para testes unitários."""
    from app.domain.entities.customer import Customer

    # CPF 529.982.247-25 é válido pelo algoritmo da Receita Federal
    return Customer.create(
        cpf="529.982.247-25",
        nome="João Silva",
        email="joao@example.com",
        cep="01310100",
        telefone="11999999999",
    )


@pytest.fixture
def sample_quotation(sample_customer):
    """Sample Quotation entity para testes unitários."""
    from app.domain.entities.quotation import Quotation, QuotationStatus

    quotation = Quotation.create(
        customer_id=sample_customer.id,
        product_id="prod_test_001",
        quantity=100,
        cep="01310100",
        valor_produto_cents=450000,  # R$ 4.500,00
        valor_frete_cents=50000,     # R$ 500,00
    )
    return quotation


@pytest.fixture
def sample_admin_user():
    """Sample AdminUser entity para testes unitários."""
    from app.domain.entities.admin_user import AdminUser, AdminRole
    from datetime import datetime

    return AdminUser(
        id="admin_test_001",
        nome="Admin Teste",
        email="admin@strema.com",  # type: ignore[arg-type]
        role=AdminRole.ADMIN,
        senha_hash="$2b$12$dummy_hash_for_tests_only",
        ativo=True,
        ultimo_login=None,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )


# ---------------------------------------------------------------------------
# MOCK FIXTURES
# ---------------------------------------------------------------------------


@pytest.fixture
def mock_stripe_client(mocker):
    """Mock stripe.PaymentIntent.create."""
    return mocker.patch("stripe.PaymentIntent.create")


@pytest.fixture
def mock_melhor_envio_api(mocker):
    """Mock requests.post para Melhor Envio."""
    return mocker.patch("requests.post")


@pytest.fixture
async def mock_stripe_adapter():
    """Mock do StripeAdapter com métodos necessários para testes de integração."""

    class MockStripeAdapter:
        def __init__(self):
            self.webhooks_processed = set()

        async def create_payment_intent(
            self, amount_cents: int, currency: str, metadata: dict
        ) -> dict:
            return {
                "id": f"pi_test_{amount_cents}",
                "status": "requires_payment_method",
                "client_secret": f"pi_test_{amount_cents}_secret",
                "amount": amount_cents,
                "currency": currency,
                "metadata": metadata,
            }

        async def cancel_payment_intent(self, stripe_id: str) -> None:
            pass

        async def create_refund(
            self, stripe_id: str, amount_cents: int | None = None
        ) -> dict:
            return {
                "id": f"ref_test_{stripe_id}",
                "status": "succeeded",
                "amount": amount_cents or 10000,
            }

        def verify_webhook(self, payload: bytes, signature: str) -> dict:
            import json
            return json.loads(payload)

    return MockStripeAdapter()


@pytest.fixture
async def mock_melhor_envio():
    """Mock do MelhorEnvioAdapter com opções de frete simuladas."""

    class MockMelhorEnvio:
        def __init__(self):
            self.call_count = 0

        async def calculate_shipping(
            self, cep_origem: str, cep_destino: str, weight_kg: float
        ) -> list[dict]:
            self.call_count += 1
            return [
                {
                    "id": "1001",
                    "name": "Sedex",
                    "carrier": {"name": "Correios"},
                    "price": "50.00",
                    "delivery_time": 3,
                    "error": False,
                },
                {
                    "id": "1002",
                    "name": "PAC",
                    "carrier": {"name": "Correios"},
                    "price": "30.00",
                    "delivery_time": 7,
                    "error": False,
                },
                {
                    "id": "1004",
                    "name": "Express",
                    "carrier": {"name": "JadLog"},
                    "price": "75.00",
                    "delivery_time": 2,
                    "error": False,
                },
            ]

    return MockMelhorEnvio()


@pytest.fixture
async def mock_all_adapters(mock_stripe_adapter, mock_melhor_envio, mocker):
    """Combina todos os mocks necessários para testes E2E."""
    mocker.patch(
        "app.application.services.resend_service.ResendService._send",
        return_value=None,
    )
    return {
        "stripe": mock_stripe_adapter,
        "melhor_envio": mock_melhor_envio,
    }


@pytest.fixture(autouse=True)
def mock_external_adapters_globally(mocker, mock_stripe_adapter, mock_melhor_envio):
    """Mocks globalmente os métodos de StripeAdapter e MelhorEnvioAdapter para que
    endpoints que os instanciem diretamente usem os mocks em vez de chamar APIs reais.
    """
    mocker.patch(
        "app.infrastructure.external.stripe_adapter.StripeAdapter.create_payment_intent",
        side_effect=mock_stripe_adapter.create_payment_intent
    )
    mocker.patch(
        "app.infrastructure.external.stripe_adapter.StripeAdapter.cancel_payment_intent",
        side_effect=mock_stripe_adapter.cancel_payment_intent
    )
    mocker.patch(
        "app.infrastructure.external.stripe_adapter.StripeAdapter.create_refund",
        side_effect=mock_stripe_adapter.create_refund
    )
    mocker.patch(
        "app.infrastructure.external.stripe_adapter.StripeAdapter.verify_webhook",
        side_effect=mock_stripe_adapter.verify_webhook
    )

    mocker.patch(
        "app.infrastructure.external.melhor_envio_adapter.MelhorEnvioAdapter.calculate_shipping",
        side_effect=mock_melhor_envio.calculate_shipping
    )


# ---------------------------------------------------------------------------
# FACTORY FIXTURES — criação de entidades persistidas no banco de teste
# ---------------------------------------------------------------------------


@pytest.fixture
async def create_test_quotation(db_session):
    """Factory para criar Quotations no banco de testes."""
    from app.domain.entities.quotation import Quotation, QuotationStatus
    from app.infrastructure.repositories.quotation_repository_impl import (
        QuotationRepositoryImpl,
    )

    async def _create(**kwargs) -> Quotation:
        quotation = Quotation.create(
            customer_id=kwargs.get("customer_id", "cust_test_001"),
            product_id=kwargs.get("product_id", "prod_test_001"),
            quantity=kwargs.get("quantity", 100),
            cep=kwargs.get("cep", "01310100"),
            valor_produto_cents=int(kwargs.get("valor_total", 5000.00) * 100 * 0.9),
            valor_frete_cents=int(kwargs.get("valor_total", 5000.00) * 100 * 0.1),
        )
        if kwargs.get("status") == QuotationStatus.APPROVED:
            quotation.approve()

        repo = QuotationRepositoryImpl(db_session)
        return await repo.create(quotation)

    return _create


@pytest.fixture
async def create_test_order(db_session):
    """Factory para criar Orders no banco de testes."""
    from app.domain.entities.order import Order
    from app.infrastructure.repositories.order_repository_impl import (
        OrderRepositoryImpl,
    )

    async def _create(**kwargs) -> Order:
        order = Order.create_from_quotation(
            customer_id=kwargs.get("customer_id", "cust_test_001"),
            quotation_id=kwargs.get("quotation_id", "quot_test_001"),
            total_cents=kwargs.get("total_cents", 500000),
            observacoes=kwargs.get("observacoes"),
        )
        repo = OrderRepositoryImpl(db_session)
        return await repo.create(order)

    return _create


@pytest.fixture
async def create_test_payment(db_session):
    """Factory para criar Payments no banco de testes."""
    from app.domain.entities.payment import Payment
    from app.infrastructure.repositories.payment_repository_impl import (
        PaymentRepositoryImpl,
    )

    async def _create(**kwargs) -> Payment:
        payment = Payment.create(
            order_id=kwargs.get("order_id", "order_test_001"),
            stripe_id=kwargs.get("stripe_id", "pi_test_001"),
            valor_cents=kwargs.get("valor_cents", 500000),
        )
        repo = PaymentRepositoryImpl(db_session)
        return await repo.create(payment)

    return _create
