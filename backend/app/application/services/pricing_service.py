"""Serviço de precificação — cálculo de preço de produto com descontos por volume.

Regras de negócio:
- Preço base por unidade: R$ 50,00.
- Descontos progressivos por quantidade:
    ≥ 100  unidades: 5%
    ≥ 500  unidades: 10%
    ≥ 1000 unidades: 15%
- Desconto é aplicado sobre o total (quantidade × preço base).
"""

import logging
from decimal import Decimal

from app.domain.value_objects.money import Money

logger = logging.getLogger(__name__)


class PricingService:
    """Calcula preço final com descontos por volume.

    Não possui dependências externas — lógica pura de negócio.
    """

    # Preço base por unidade em centavos (R$ 50,00)
    BASE_PRICE_CENTS: int = 5_000

    # Limites de volume → taxa de desconto (ordenados do menor para o maior)
    VOLUME_DISCOUNT: dict[int, float] = {
        100: 0.05,
        500: 0.10,
        1000: 0.15,
    }

    def calculate_total(self, quantity: int) -> Money:
        """Calcula valor total do produto com desconto por volume.

        Args:
            quantity: Quantidade de unidades (deve ser > 0).

        Returns:
            Money com valor total em BRL.

        Raises:
            ValueError: Se quantity <= 0.
        """
        if quantity <= 0:
            raise ValueError(
                f"Quantidade deve ser positiva para calcular preço. Recebeu: {quantity}."
            )

        base_cents = self.BASE_PRICE_CENTS * quantity
        discount_rate = self._get_discount_rate(quantity)
        discount_cents = int(
            (Decimal(base_cents) * Decimal(str(discount_rate))).to_integral_value()
        )
        total_cents = base_cents - discount_cents

        logger.debug(
            "pricing_calculated",
            extra={
                "quantity": quantity,
                "base_cents": base_cents,
                "discount_rate": discount_rate,
                "discount_cents": discount_cents,
                "total_cents": total_cents,
            },
        )
        return Money(total_cents)

    def _get_discount_rate(self, quantity: int) -> float:
        """Retorna taxa de desconto aplicável dado o volume.

        Aplica o maior desconto disponível para a quantidade informada.
        """
        for min_qty, rate in sorted(self.VOLUME_DISCOUNT.items(), reverse=True):
            if quantity >= min_qty:
                return rate
        return 0.0

    def get_unit_price(self, quantity: int) -> Money:
        """Retorna preço unitário efetivo após desconto.

        Útil para exibir ao cliente o preço por unidade na cotação.
        """
        total = self.calculate_total(quantity)
        unit_cents = total.amount_cents // quantity
        return Money(unit_cents)
