import pytest


class TestCustomer:
    """Test Customer entity"""

    def test_create_customer(self, sample_customer):
        """Customer should be created with valid data"""
        assert sample_customer.cpf == "12345678901"
        assert sample_customer.email == "joao@example.com"
        assert sample_customer.nome == "João Silva"

    def test_customer_id_not_empty(self, sample_customer):
        """Customer ID should not be empty"""
        assert sample_customer.id is not None
        assert len(sample_customer.id) > 0

    def test_customer_has_all_required_fields(self, sample_customer):
        """Customer should have all required fields"""
        assert hasattr(sample_customer, 'cpf')
        assert hasattr(sample_customer, 'nome')
        assert hasattr(sample_customer, 'email')
        assert hasattr(sample_customer, 'cep')
        assert hasattr(sample_customer, 'telefone')
        assert hasattr(sample_customer, 'data_cadastro')
