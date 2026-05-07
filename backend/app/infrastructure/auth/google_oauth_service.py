"""Serviço de validação do Google OAuth 2.0 ID Token.

Fluxo seguro:
1. Frontend envia o ID token recebido do Google ao backend.
2. Backend valida a assinatura usando as chaves públicas do Google.
3. Backend verifica que email_verified == True (OBRIGATORIO).
4. Backend extrai dados e emite JWT interno.

O access_token do Google NUNCA é armazenado.
"""

from dataclasses import dataclass

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

from app.core.config import settings


class InvalidGoogleTokenError(Exception):
    """ID token do Google inválido ou expirado."""

    def __init__(self, reason: str = "") -> None:
        super().__init__(f"Token Google inválido: {reason}")


class UnverifiedEmailError(Exception):
    """Email da conta Google não está verificado pelo Google."""

    def __init__(self, email: str = "") -> None:
        self.email = email
        super().__init__(
            f"Email '{email}' não verificado pelo Google. "
            "Apenas contas com email verificado são aceitas."
        )


@dataclass(frozen=True)
class GoogleUserInfo:
    """Dados extraídos do ID token do Google após validação."""

    google_id: str    # Identificador único e permanente da conta Google
    email: str        # Email verificado pelo Google
    name: str         # Nome completo (pode estar vazio)
    picture: str | None = None  # URL da foto de perfil (opcional)


class GoogleOAuthService:
    """Valida ID tokens do Google e extrai dados do usuário."""

    def verify_id_token(self, id_token_str: str) -> GoogleUserInfo:
        """Valida o ID token e retorna dados do usuário.

        Args:
            id_token_str: JWT enviado pelo frontend após autenticação Google.

        Returns:
            GoogleUserInfo com dados verificados.

        Raises:
            InvalidGoogleTokenError: Token inválido, expirado ou mal-formado.
            UnverifiedEmailError: Email da conta Google não está verificado.
        """
        try:
            idinfo = id_token.verify_oauth2_token(
                id_token_str,
                google_requests.Request(),
                settings.GOOGLE_OAUTH_CLIENT_ID,
            )
        except ValueError as exc:
            raise InvalidGoogleTokenError(str(exc)) from exc

        # CRITICO: Rejeitar contas com email não verificado.
        # Contas não verificadas podem ser criadas facilmente para spam/fraude.
        if not idinfo.get("email_verified"):
            raise UnverifiedEmailError(idinfo.get("email", ""))

        return GoogleUserInfo(
            google_id=idinfo["sub"],
            email=idinfo["email"],
            name=idinfo.get("name", ""),
            picture=idinfo.get("picture"),
        )
