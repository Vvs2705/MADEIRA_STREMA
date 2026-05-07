import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from httpx import AsyncClient
import sys
from pathlib import Path

# Add backend to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from app.infrastructure.database.models import Base
from app.main import app
from app.infrastructure.database import get_db

# ===== DATABASE FIXTURES =====

@pytest.fixture(scope="session")
def engine():
    """In-memory SQLite engine for all tests"""
    return create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

@pytest.fixture(scope="session")
def tables(engine):
    """Create all tables once per session"""
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)

@pytest.fixture
def db_session(engine, tables):
    """Fresh database session for each test"""
    connection = engine.connect()
    transaction = connection.begin()
    Session = sessionmaker(bind=connection)
    session = Session()

    yield session

    session.close()
    transaction.rollback()
    connection.close()

@pytest.fixture
def override_get_db(db_session):
    """Override FastAPI dependency injection"""
    def _override_get_db():
        return db_session

    app.dependency_overrides[get_db] = _override_get_db
    yield
    app.dependency_overrides.clear()

@pytest.fixture
async def client(override_get_db):
    """AsyncClient for testing FastAPI endpoints"""
    async with AsyncClient(app=app, base_url="http://test") as ac:
        yield ac

# ===== ENTITY FIXTURES =====

@pytest.fixture
def sample_customer():
    """Sample Customer entity for tests"""
    from app.domain.entities.customer import Customer
    from datetime import datetime

    return Customer(
        id="cust_test_001",
        cpf="12345678901",
        nome="João Silva",
        email="joao@example.com",
        cep="12345678",
        telefone="1199999999",
        data_cadastro=datetime.now(),
    )

@pytest.fixture
def sample_quotation(sample_customer):
    """Sample Quotation entity for tests"""
    from app.domain.entities.quotation import Quotation, QuotationStatus
    from datetime import datetime

    return Quotation(
        id="quot_test_001",
        customer_id=sample_customer.id,
        product_id="prod_test_001",
        quantity=100,
        cep=sample_customer.cep,
        status=QuotationStatus.PENDING,
        valor_total=5000.0,
        data_cotacao=datetime.now(),
    )

@pytest.fixture
def sample_admin_user():
    """Sample AdminUser entity for tests"""
    from app.domain.entities.admin_user import AdminUser, AdminRole
    from datetime import datetime

    return AdminUser(
        id="admin_test_001",
        nome="Admin Teste",
        email="admin@strema.com",
        role=AdminRole.ADMIN,
        senha_hash="$2b$12$...",  # Bcrypt hash dummy
        data_criacao=datetime.now(),
    )

# ===== MOCK FIXTURES =====

@pytest.fixture
def mock_stripe_client(mocker):
    """Mock Stripe client"""
    return mocker.patch("stripe.PaymentIntent.create")

@pytest.fixture
def mock_melhor_envio_api(mocker):
    """Mock Melhor Envio API"""
    return mocker.patch("requests.post")


# ===== STRIPE INTEGRATION TEST FIXTURES =====

@pytest.fixture
async def mock_stripe_adapter(mocker):
    """Mock adapter para Stripe com métodos necessários para testes de integração"""
    from app.domain.value_objects.money import Money

    class MockStripeAdapter:
        def __init__(self):
            self.webhooks_processed = set()  # Track event_ids para idempotência

        async def create_payment_intent(
            self, amount_cents: int, currency: str, metadata: dict
        ) -> dict:
            """Simula criação de PaymentIntent"""
            return {
                "id": f"pi_test_{amount_cents}",
                "status": "requires_payment_method",
                "client_secret": f"pi_test_{amount_cents}_secret",
                "amount": amount_cents,
                "currency": currency,
                "metadata": metadata,
            }

        async def cancel_payment_intent(self, stripe_id: str) -> None:
            """Simula cancelamento de PaymentIntent"""
            pass

        async def create_refund(
            self, stripe_id: str, amount_cents: int | None = None
        ) -> dict:
            """Simula reembolso"""
            return {
                "id": f"ref_test_{stripe_id}",
                "status": "succeeded",
                "amount": amount_cents or 10000,
            }

        def verify_webhook(self, payload: bytes, signature: str) -> dict:
            """Valida assinatura webhook Stripe (mock — aceita sempre)"""
            import json

            return json.loads(payload)

    return MockStripeAdapter()


@pytest.fixture
async def mock_melhor_envio():
    """Mock adapter para Melhor Envio com opções de frete"""
    from app.domain.value_objects.money import Money

    class MockMelhorEnvio:
        def __init__(self):
            self.call_count = 0

        async def calculate_shipping(
            self, cep_origem: str, cep_destino: str, weight_kg: float
        ) -> list[dict]:
            """Simula cálculo de frete com opções fake"""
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
    """Combina todos os mocks necessários para testes E2E"""
    # Patch de ResendService (email)
    mocker.patch(
        "app.application.services.resend_service.ResendService.send_email",
        return_value=None,
    )

    return {
        "stripe": mock_stripe_adapter,
        "melhor_envio": mock_melhor_envio,
    }


# ===== ORDER AND QUOTATION FACTORIES (para testes de integração) =====

@pytest.fixture
async def create_test_quotation(db_session):
    """Factory para criar quotations de teste no banco"""
    from app.domain.entities.quotation import Quotation, QuotationStatus
    from app.domain.value_objects.money import Money
    from app.infrastructure.repositories.quotation_repository_impl import (
        QuotationRepositoryImpl,
    )

    async def _create(**kwargs) -> Quotation:
        defaults = {
            "customer_id": kwargs.get("customer_id", "cust_test_001"),
            "product_id": kwargs.get("product_id", "prod_test_001"),
            "quantity": kwargs.get("quantity", 100),
            "cep": kwargs.get("cep", "01310100"),
            "valor_total": kwargs.get("valor_total", 5000.00),
            "status": kwargs.get("status", QuotationStatus.APPROVED),
        }

        repo = QuotationRepositoryImpl(db_session)
        quotation = Quotation.create(**defaults)
        return await repo.create(quotation)

    return _create


@pytest.fixture
async def create_test_order(db_session):
    """Factory para criar orders de teste no banco"""
    from app.domain.entities.order import Order
    from app.infrastructure.repositories.order_repository_impl import (
        OrderRepositoryImpl,
    )

    async def _create(**kwargs) -> Order:
        defaults = {
            "customer_id": kwargs.get("customer_id", "cust_test_001"),
            "quotation_id": kwargs.get("quotation_id", "quot_test_001"),
            "total_cents": kwargs.get("total_cents", 500000),
        }

        repo = OrderRepositoryImpl(db_session)
        order = Order.create_from_quotation(**defaults)
        return await repo.create(order)

    return _create


@pytest.fixture
async def create_test_payment(db_session):
    """Factory para criar payments de teste no banco"""
    from app.domain.entities.payment import Payment
    from app.infrastructure.repositories.payment_repository_impl import (
        PaymentRepositoryImpl,
    )

    async def _create(**kwargs) -> Payment:
        defaults = {
            "order_id": kwargs.get("order_id", "order_test_001"),
            "stripe_id": kwargs.get("stripe_id", "pi_test_001"),
            "valor_cents": kwargs.get("valor_cents", 500000),
        }

        repo = PaymentRepositoryImpl(db_session)
        payment = Payment.create(**defaults)
        return await repo.create(payment)

    return _create
