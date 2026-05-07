"""Value Object Money — valor monetário imutável com moeda explícita.

Regra de negócio: valores são armazenados em centavos (int) para evitar
problemas de ponto flutuante. A representação externa usa Decimal.
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal


class NegativeMoneyError(ValueError):
    """Valor monetário não pode ser negativo."""

    def __init__(self, amount: float | int | Decimal) -> None:
        super().__init__(f"Valor monetário inválido: {amount}. Deve ser >= 0.")


class CurrencyMismatchError(ValueError):
    """Operação entre moedas diferentes não é permitida."""

    def __init__(self, a: str, b: str) -> None:
        super().__init__(f"Moedas incompatíveis: '{a}' e '{b}'.")


@dataclass(frozen=True)
class Money:
    """Valor monetário imutável com suporte a operações básicas.

    Attributes:
        amount_cents: Valor em centavos (inteiro, sempre >= 0).
        currency: Código ISO 4217 da moeda (ex: 'BRL', 'USD').
    """

    amount_cents: int
    currency: str = "BRL"

    def __post_init__(self) -> None:
        if self.amount_cents < 0:
            raise NegativeMoneyError(self.amount_cents)
        object.__setattr__(self, "currency", self.currency.upper())

    @classmethod
    def from_decimal(cls, amount: Decimal, currency: str = "BRL") -> Money:
        """Cria Money a partir de Decimal (ex: Decimal('123.45'))."""
        cents = int((amount * 100).to_integral_value(ROUND_HALF_UP))
        return cls(amount_cents=cents, currency=currency)

    @classmethod
    def from_float(cls, amount: float, currency: str = "BRL") -> Money:
        """Cria Money a partir de float — use com cautela."""
        return cls.from_decimal(Decimal(str(amount)), currency)

    @property
    def amount(self) -> Decimal:
        """Retorna valor como Decimal com 2 casas decimais."""
        return Decimal(self.amount_cents) / 100

    def add(self, other: Money) -> Money:
        if self.currency != other.currency:
            raise CurrencyMismatchError(self.currency, other.currency)
        return Money(self.amount_cents + other.amount_cents, self.currency)

    def subtract(self, other: Money) -> Money:
        if self.currency != other.currency:
            raise CurrencyMismatchError(self.currency, other.currency)
        result = self.amount_cents - other.amount_cents
        if result < 0:
            raise NegativeMoneyError(result)
        return Money(result, self.currency)

    def multiply(self, factor: int | float) -> Money:
        cents = int(
            (Decimal(self.amount_cents) * Decimal(str(factor))).to_integral_value(
                ROUND_HALF_UP
            )
        )
        if cents < 0:
            raise NegativeMoneyError(cents)
        return Money(cents, self.currency)

    def __str__(self) -> str:
        return f"{self.currency} {self.amount:.2f}"

    def __repr__(self) -> str:
        return f"Money(amount_cents={self.amount_cents}, currency='{self.currency}')"

    def __lt__(self, other: Money) -> bool:
        if self.currency != other.currency:
            raise CurrencyMismatchError(self.currency, other.currency)
        return self.amount_cents < other.amount_cents

    def __le__(self, other: Money) -> bool:
        return self == other or self < other

    def __gt__(self, other: Money) -> bool:
        return not self <= other

    def __ge__(self, other: Money) -> bool:
        return not self < other
