"""Entidade Customer — cliente B2B da Madeireira Strema.

Regras de negócio:
- CPF e email são únicos por cliente.
- CPF é validado pelo algoritmo da Receita Federal.
- Telefone é armazenado apenas com dígitos (DDD + número).
- Cliente inativo não pode realizar novas cotações ou pedidos.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import datetime

from app.domain.value_objects.cpf import CPF
from app.domain.value_objects.cep import CEP
from app.domain.value_objects.email import Email


@dataclass
class Customer:
    """Representa um cliente B2B cadastrado no sistema.

    Attributes:
        id: UUID único gerado automaticamente.
        cpf: CPF validado (Value Object).
        nome: Nome completo ou razão social.
        email: Email validado (Value Object).
        cep: CEP de entrega padrão (Value Object).
        telefone: Telefone com DDD (apenas dígitos).
        ativo: Se o cliente pode realizar operações.
        data_cadastro: Timestamp de criação (UTC).
        updated_at: Timestamp da última atualização (UTC).
    """

    cpf: CPF
    nome: str
    email: Email
    cep: CEP
    telefone: str
    id: str = field(default_factory=lambda: str(uuid.uuid4()))
    ativo: bool = True
    data_cadastro: datetime = field(default_factory=datetime.utcnow)
    updated_at: datetime = field(default_factory=datetime.utcnow)

    def __post_init__(self) -> None:
        self._validate()

    def _validate(self) -> None:
        if not self.nome or not self.nome.strip():
            raise ValueError("Nome do cliente não pode ser vazio.")
        if not self.telefone or len(self.telefone) < 10:
            raise ValueError(
                "Telefone inválido. Informe DDD + número (mínimo 10 dígitos)."
            )
        # Garante apenas dígitos no telefone
        import re
        digits = re.sub(r"\D", "", self.telefone)
        if len(digits) < 10 or len(digits) > 11:
            raise ValueError(
                f"Telefone '{self.telefone}' inválido. "
                "Informe DDD (2 dígitos) + número (8 ou 9 dígitos)."
            )
        object.__setattr__(self, "telefone", digits) if False else setattr(  # type: ignore[func-returns-value]
            self, "telefone", digits
        )

    @classmethod
    def create(
        cls,
        cpf: str,
        nome: str,
        email: str,
        cep: str,
        telefone: str,
    ) -> Customer:
        """Factory method que instancia Customer com validação de Value Objects.

        Args:
            cpf: CPF no formato XXX.XXX.XXX-XX ou só dígitos.
            nome: Nome completo ou razão social.
            email: Endereço de email.
            cep: CEP no formato XXXXX-XXX ou só dígitos.
            telefone: Telefone com DDD.

        Returns:
            Instância validada de Customer.
        """
        return cls(
            cpf=CPF(cpf),
            nome=nome.strip(),
            email=Email(email),
            cep=CEP(cep),
            telefone=telefone,
        )

    def update_contact(self, email: str | None = None, telefone: str | None = None, cep: str | None = None) -> None:
        """Atualiza dados de contato do cliente."""
        if email:
            self.email = Email(email)
        if telefone:
            self.telefone = telefone
            self._validate()
        if cep:
            self.cep = CEP(cep)
        self.updated_at = datetime.utcnow()

    def deactivate(self) -> None:
        """Desativa o cliente impedindo novas operações."""
        self.ativo = False
        self.updated_at = datetime.utcnow()

    def activate(self) -> None:
        """Reativa o cliente."""
        self.ativo = True
        self.updated_at = datetime.utcnow()

    def __repr__(self) -> str:
        return f"Customer(id='{self.id}', cpf='{self.cpf.formatted}', nome='{self.nome}')"
