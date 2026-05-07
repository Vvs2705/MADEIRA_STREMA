# Backend Tests

## Setup

```bash
pip install -r requirements-test.txt
```

## Rodar Testes

```bash
# Todos os testes
pytest

# Com coverage
pytest --cov=app

# Apenas unit tests
pytest -m unit

# Apenas integration tests
pytest -m integration

# Watch mode (requer pytest-watch)
pytest-watch
```

## Estrutura

- `unit/` — Testes de domínio e aplicação
  - `domain/` — Testes de entities e value objects
  - `application/` — Testes de use cases e services
- `integration/` — Testes de API e integração com banco

## Fixtures Disponíveis

- `sample_customer` — Customer de teste
- `sample_quotation` — Quotation de teste
- `sample_admin_user` — AdminUser de teste
- `db_session` — Banco in-memory isolado por teste
- `client` — AsyncClient para testes de API
- `mock_stripe_client` — Mock do Stripe
- `mock_melhor_envio_api` — Mock da API de envio

## Marcadores

```bash
# Rodar apenas testes rápidos
pytest -m "not slow"

# Rodar apenas async
pytest -m asyncio
```

## Boas Práticas

1. **AAA Pattern** — Arrange, Act, Assert
2. **Nomes descritivos** — `test_create_customer_with_valid_cpf`
3. **Uma asserção por teste** (ou testes muito focados)
4. **Fixtures reutilizáveis** — não repetir setup
5. **Mocks apenas nas fronteiras** — HTTP, filesystem, external APIs

## Estrutura de um teste

```python
class TestCustomerUseCase:
    """Test CreateCustomerUseCase"""

    def test_creates_customer_when_cpf_is_valid(self, db_session):
        # Arrange
        use_case = CreateCustomerUseCase(db_session)
        dto = CreateCustomerDTO(cpf="12345678901", ...)

        # Act
        result = use_case.execute(dto)

        # Assert
        assert result.id is not None
        assert result.cpf == "12345678901"
```
