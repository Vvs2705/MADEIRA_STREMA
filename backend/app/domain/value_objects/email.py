"""Value Object Email — validado e imutável.

Regra de negócio: email é normalizado (lowercase, strip) e validado pelo
padrão RFC 5322 simplificado. A validação aprofundada (DNS MX) ocorre na
camada de infraestrutura via `email-validator`.
"""

from __future__ import annotations

import re
from dataclasses import dataclass


class InvalidEmailError(ValueError):
    """Email inválido."""

    def __init__(self, email: str) -> None:
        super().__init__(f"Email inválido: '{email}'.")


_EMAIL_RE = re.compile(
    r"^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$"
)


@dataclass(frozen=True)
class Email:
    """Email normalizado (lowercase) e imutável.

    Attributes:
        value: Endereço de email em lowercase.
    """

    value: str

    def __post_init__(self) -> None:
        normalized = self.value.strip().lower()
        if not _EMAIL_RE.match(normalized):
            raise InvalidEmailError(self.value)
        object.__setattr__(self, "value", normalized)

    @property
    def domain(self) -> str:
        """Retorna o domínio do email (parte após o @)."""
        return self.value.split("@")[1]

    def __str__(self) -> str:
        return self.value

    def __repr__(self) -> str:
        return f"Email('{self.value}')"
