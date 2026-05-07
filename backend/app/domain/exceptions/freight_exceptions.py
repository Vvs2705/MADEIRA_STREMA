"""Exceções de domínio para a entidade Freight."""


class FreightNotFoundError(Exception):
    """Levantado quando frete não é encontrado."""

    def __init__(self, freight_id: str) -> None:
        self.freight_id = freight_id
        super().__init__(f"Frete não encontrado: '{freight_id}'.")


class FreightCalculationError(Exception):
    """Levantado quando cálculo de frete falha (CEP inválido, serviço indisponível, etc.)."""

    def __init__(self, reason: str) -> None:
        self.reason = reason
        super().__init__(f"Erro ao calcular frete: {reason}.")
