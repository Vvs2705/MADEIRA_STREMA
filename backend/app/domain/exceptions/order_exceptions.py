"""Exceções de domínio para a entidade Order."""


class OrderNotFoundError(Exception):
    """Levantado quando pedido não é encontrado."""

    def __init__(self, order_id: str) -> None:
        self.order_id = order_id
        super().__init__(f"Pedido não encontrado: '{order_id}'.")


class OrderCannotBeCancelledError(Exception):
    """Levantado quando pedido não pode ser cancelado dado seu status atual."""

    def __init__(self, order_id: str, current_status: str) -> None:
        self.order_id = order_id
        self.current_status = current_status
        super().__init__(
            f"Pedido '{order_id}' não pode ser cancelado. Status atual: '{current_status}'."
        )


class InvalidOrderStatusTransitionError(Exception):
    """Levantado quando transição de status do pedido não é permitida."""

    def __init__(self, from_status: str, to_status: str) -> None:
        self.from_status = from_status
        self.to_status = to_status
        super().__init__(
            f"Transição de status inválida: '{from_status}' → '{to_status}'."
        )
