"""Exceções de domínio para a entidade Payment."""


class PaymentNotFoundError(Exception):
    """Levantado quando pagamento não é encontrado."""

    def __init__(self, identifier: str) -> None:
        self.identifier = identifier
        super().__init__(f"Pagamento não encontrado: '{identifier}'.")


class PaymentAlreadyProcessedError(Exception):
    """Levantado quando tentativa de processar pagamento já concluído."""

    def __init__(self, payment_id: str) -> None:
        self.payment_id = payment_id
        super().__init__(f"Pagamento '{payment_id}' já foi processado.")
