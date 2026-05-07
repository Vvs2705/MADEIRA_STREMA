"""Exceções de domínio para a entidade Customer."""


class CustomerAlreadyExistsError(Exception):
    """Levantado quando tentativa de criar cliente com CPF ou email já existente."""

    def __init__(self, field: str, value: str) -> None:
        self.field = field
        self.value = value
        super().__init__(f"Cliente já existe com {field}='{value}'.")


class CustomerNotFoundError(Exception):
    """Levantado quando cliente não é encontrado pelo identificador fornecido."""

    def __init__(self, identifier: str) -> None:
        self.identifier = identifier
        super().__init__(f"Cliente não encontrado: '{identifier}'.")


class InvalidCPFError(Exception):
    """Levantado quando CPF fornecido é inválido."""

    def __init__(self, cpf: str) -> None:
        self.cpf = cpf
        super().__init__(f"CPF inválido: '{cpf}'.")
