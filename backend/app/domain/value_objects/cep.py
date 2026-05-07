"""Value Object CEP — validado e imutável.

Regra de negócio: CEP é sempre armazenado com 8 dígitos (sem hífen).
Formato aceito: 00000-000 ou 00000000.
"""

from __future__ import annotations

import re
from dataclasses import dataclass


class InvalidCEPError(ValueError):
    """CEP fora do formato esperado."""

    def __init__(self, cep: str) -> None:
        super().__init__(f"CEP inválido: '{cep}'. Esperado: 8 dígitos numéricos.")


@dataclass(frozen=True)
class CEP:
    """CEP normalizado (8 dígitos) e imutável.

    Attributes:
        value: CEP normalizado (apenas dígitos, 8 caracteres).
    """

    value: str

    def __post_init__(self) -> None:
        normalized = self._normalize(self.value)
        if not self._is_valid(normalized):
            raise InvalidCEPError(self.value)
        object.__setattr__(self, "value", normalized)

    @staticmethod
    def _normalize(cep: str) -> str:
        return re.sub(r"\D", "", cep)

    @staticmethod
    def _is_valid(cep: str) -> bool:
        return bool(re.fullmatch(r"\d{8}", cep))

    @property
    def formatted(self) -> str:
        """Retorna CEP no formato XXXXX-XXX."""
        return f"{self.value[:5]}-{self.value[5:]}"

    def __str__(self) -> str:
        return self.value

    def __repr__(self) -> str:
        return f"CEP('{self.formatted}')"
