"""Value Object CPF — validado e imutável.

Regra de negócio: CPF é sempre armazenado apenas com dígitos (sem pontos/traço),
mas pode ser instanciado com formatação. A validação usa o algoritmo oficial
da Receita Federal (dígitos verificadores mod11).
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from app.domain.exceptions.customer_exceptions import InvalidCPFError


@dataclass(frozen=True)
class CPF:
    """CPF validado pelo algoritmo da Receita Federal.

    Attributes:
        value: CPF normalizado (apenas dígitos, 11 caracteres).
    """

    value: str

    def __post_init__(self) -> None:
        normalized = self._normalize(self.value)
        if not self._is_valid(normalized):
            raise InvalidCPFError(self.value)
        # frozen=True impede atribuição direta, usa object.__setattr__
        object.__setattr__(self, "value", normalized)

    @staticmethod
    def _normalize(cpf: str) -> str:
        """Remove pontos e traço, mantendo apenas dígitos."""
        return re.sub(r"\D", "", cpf)

    @staticmethod
    def _is_valid(cpf: str) -> bool:
        """Valida CPF pelo algoritmo oficial (dígitos verificadores mod11)."""
        if len(cpf) != 11:
            return False
        # Rejeita sequências triviais (111.111.111-11, etc.)
        if cpf == cpf[0] * 11:
            return False

        def calc_digit(digits: str, weights: range) -> int:
            total = sum(int(d) * w for d, w in zip(digits, weights))
            remainder = total % 11
            return 0 if remainder < 2 else 11 - remainder

        first = calc_digit(cpf[:9], range(10, 1, -1))
        second = calc_digit(cpf[:10], range(11, 1, -1))
        return cpf[9] == str(first) and cpf[10] == str(second)

    @property
    def formatted(self) -> str:
        """Retorna CPF no formato XXX.XXX.XXX-XX."""
        v = self.value
        return f"{v[:3]}.{v[3:6]}.{v[6:9]}-{v[9:]}"

    def __str__(self) -> str:
        return self.value

    def __repr__(self) -> str:
        return f"CPF('{self.formatted}')"
