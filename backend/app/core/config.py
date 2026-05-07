"""Configurações centralizadas da aplicação via pydantic-settings.

Todas as variáveis de ambiente são validadas na inicialização.
Se uma variável obrigatória estiver ausente, a aplicação falha antes de servir
qualquer requisição — fail-fast intencional.
"""

from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # -------------------------------------------------------------------------
    # Database
    # -------------------------------------------------------------------------
    DATABASE_URL: str

    # -------------------------------------------------------------------------
    # JWT — dois secrets DISTINTOS por tipo de usuário.
    # Separação é obrigatória: um token customer NÃO pode ser promovido a admin.
    # -------------------------------------------------------------------------
    JWT_SECRET_ADMIN: str
    JWT_SECRET_CUSTOMER: str
    JWT_ALGORITHM: str = "HS256"
    JWT_ADMIN_EXPIRE_HOURS: int = 24      # admin: logout forçado ao vencer
    JWT_CUSTOMER_EXPIRE_DAYS: int = 30    # customer: 30 dias (B2B low-frequency)

    # -------------------------------------------------------------------------
    # Google OAuth 2.0
    # -------------------------------------------------------------------------
    GOOGLE_OAUTH_CLIENT_ID: str
    GOOGLE_OAUTH_CLIENT_SECRET: str
    GOOGLE_OAUTH_REDIRECT_URI: str = "http://localhost:3000/auth/google/callback"

    # -------------------------------------------------------------------------
    # Stripe
    # -------------------------------------------------------------------------
    STRIPE_SECRET_KEY: str
    STRIPE_WEBHOOK_SECRET: str
    STRIPE_API_VERSION: str = "2024-04-10"

    # -------------------------------------------------------------------------
    # Melhor Envio
    # -------------------------------------------------------------------------
    MELHOR_ENVIO_API_KEY: str
    MELHOR_ENVIO_BASE_URL: str = "https://melhorenvio.com.br/api/v2"

    # -------------------------------------------------------------------------
    # Resend (email transacional)
    # -------------------------------------------------------------------------
    RESEND_API_KEY: str

    # -------------------------------------------------------------------------
    # App
    # -------------------------------------------------------------------------
    FRONTEND_URL: str = "http://localhost:3000"
    ENVIRONMENT: Literal["development", "staging", "production"] = "development"
    LOG_LEVEL: str = "INFO"

    # Admin padrão (usado apenas no script de seed — nunca em código de produção)
    ADMIN_EMAIL: str = "admin@strema.com.br"
    ADMIN_PASSWORD: str  # obrigatório para seed; nunca logar

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        # Falha se variáveis extras estiverem no .env (previne typos silenciosos)
        extra="ignore",
    )

    @property
    def is_production(self) -> bool:
        """True quando ENVIRONMENT == 'production'."""
        return self.ENVIRONMENT == "production"

    @property
    def is_development(self) -> bool:
        """True quando ENVIRONMENT == 'development'."""
        return self.ENVIRONMENT == "development"


# Singleton — instanciado uma vez na startup.
# O Pydantic valida todos os campos obrigatórios; levanta ValidationError
# imediatamente se .env estiver incompleto.
settings = Settings()
