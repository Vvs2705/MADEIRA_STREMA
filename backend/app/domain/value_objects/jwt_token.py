"""Value Object JWTToken — encapsula token JWT com metadados.

Este VO representa um token já gerado, não implementa a geração em si
(responsabilidade da camada de infraestrutura/serviços de auth).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime


class InvalidJWTTokenError(ValueError):
    """Token JWT inválido ou malformado."""

    def __init__(self, reason: str = "token inválido") -> None:
        super().__init__(f"JWT inválido: {reason}.")


@dataclass(frozen=True)
class JWTToken:
    """Token JWT imutável com metadados de expiração.

    Attributes:
        value: String do token JWT.
        subject: Identificador do sujeito (user_id ou admin_id).
        expires_at: Data/hora de expiração (UTC).
        token_type: Tipo do token ('access' ou 'refresh').
    """

    value: str
    subject: str
    expires_at: datetime
    token_type: str = "access"

    def __post_init__(self) -> None:
        if not self.value or not self.value.strip():
            raise InvalidJWTTokenError("token vazio")
        if self.token_type not in ("access", "refresh"):
            raise InvalidJWTTokenError(
                f"token_type deve ser 'access' ou 'refresh', recebeu '{self.token_type}'"
            )
        # Garante que value não tenha espaços acidentais
        object.__setattr__(self, "value", self.value.strip())

    @property
    def is_expired(self) -> bool:
        """Verifica se o token já expirou (comparação UTC)."""
        return datetime.utcnow() > self.expires_at

    def __str__(self) -> str:
        return self.value

    def __repr__(self) -> str:
        return (
            f"JWTToken(subject='{self.subject}', "
            f"type='{self.token_type}', "
            f"expires_at='{self.expires_at.isoformat()}')"
        )
