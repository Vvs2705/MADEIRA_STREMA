"""Exceções de domínio para a entidade Quotation."""


class QuotationNotFoundError(Exception):
    """Levantado quando cotação não é encontrada."""

    def __init__(self, quotation_id: str) -> None:
        self.quotation_id = quotation_id
        super().__init__(f"Cotação não encontrada: '{quotation_id}'.")


class QuotationExpiredError(Exception):
    """Levantado quando cotação está expirada (>24h)."""

    def __init__(self, quotation_id: str) -> None:
        self.quotation_id = quotation_id
        super().__init__(
            f"Cotação '{quotation_id}' expirou. Solicite uma nova cotação."
        )
