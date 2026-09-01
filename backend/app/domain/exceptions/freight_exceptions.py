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


class FreightAlreadyExistsError(Exception):
    """Levantado quando tenta-se selecionar frete para um pedido que já possui frete."""

    def __init__(self, order_id: str) -> None:
        self.order_id = order_id
        super().__init__(f"Pedido '{order_id}' já possui frete selecionado.")
