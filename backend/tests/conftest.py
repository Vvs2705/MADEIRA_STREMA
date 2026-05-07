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
