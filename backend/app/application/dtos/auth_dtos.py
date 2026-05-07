"""DTOs de autenticação — entrada e saída da camada de aplicação."""

from __future__ import annotations

import re
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from app.domain.entities.customer import Customer


# ---------------------------------------------------------------------------
# Request DTOs
# ---------------------------------------------------------------------------


class CreateCustomerRequest(BaseModel):
    """Payload para cadastrar novo cliente B2B."""

    cpf: str = Field(..., description="CPF no formato XXX.XXX.XXX-XX ou só dígitos")
    nome: str = Field(..., min_length=2, max_length=200, description="Nome completo ou razão social")
    email: str = Field(..., description="Email de contato (será login Google OAuth)")
    cep: str = Field(..., description="CEP de entrega padrão")
    telefone: str = Field(..., description="Telefone com DDD (mínimo 10 dígitos)")

    @field_validator("cpf")
    @classmethod
    def validate_cpf(cls, v: str) -> str:
        digits = re.sub(r"\D", "", v)
        if len(digits) != 11:
            raise ValueError(f"CPF inválido: '{v}'. Informe 11 dígitos.")
        return digits

    @field_validator("cep")
    @classmethod
    def validate_cep(cls, v: str) -> str:
        digits = re.sub(r"\D", "", v)
        if len(digits) != 8:
            raise ValueError(f"CEP inválido: '{v}'. Informe 8 dígitos.")
        return digits

    @field_validator("telefone")
    @classmethod
    def validate_telefone(cls, v: str) -> str:
        digits = re.sub(r"\D", "", v)
        if not (10 <= len(digits) <= 11):
            raise ValueError(
                f"Telefone inválido: '{v}'. Informe DDD + número (10 ou 11 dígitos)."
            )
        return digits

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError(f"Email inválido: '{v}'.")
        return v

    @field_validator("nome")
    @classmethod
    def validate_nome(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Nome não pode ser vazio.")
        return v


class AdminLoginRequest(BaseModel):
    """Payload de autenticação para usuário admin."""

    email: str = Field(..., description="Email cadastrado do admin")
    password: str = Field(..., min_length=1, description="Senha em plain text")

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()


# ---------------------------------------------------------------------------
# Response DTOs
# ---------------------------------------------------------------------------


class CustomerResponse(BaseModel):
    """Representação de cliente para o cliente da API."""

    id: str
    nome: str
    email: str
    cep: str
    telefone: str
    ativo: bool
    data_cadastro: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_entity(cls, customer: Customer) -> CustomerResponse:
        """Converte entidade de domínio para DTO de resposta."""
        return cls(
            id=customer.id,
            nome=customer.nome,
            email=str(customer.email),
            cep=str(customer.cep),
            telefone=customer.telefone,
            ativo=customer.ativo,
            data_cadastro=customer.data_cadastro,
        )


class TokenResponse(BaseModel):
    """Resposta de autenticação com JWT."""

    access_token: str
    token_type: str = "bearer"
    expires_at: datetime
    subject_id: str
    role: Optional[str] = None
