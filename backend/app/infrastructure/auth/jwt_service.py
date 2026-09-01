"""Serviço de geração e validação de tokens JWT.

Regras de segurança:
- Admin e customer usam secrets distintos (privilege escalation impossível).
- Issuers distintos ('strema-admin' vs 'strema-customer') como camada extra.
- Claims obrigatórios: sub, exp, iat, iss.
- Nunca logar o valor do token.
"""

from datetime import datetime, timedelta, timezone

import jwt

from app.core.config import settings
from app.domain.value_objects import JWTToken


class JWTService:
    """Gera e valida tokens JWT para admin e customer."""

    # ------------------------------------------------------------------
    # Geração
    # ------------------------------------------------------------------

    def create_admin_token(self, admin_id: str, role: str) -> JWTToken:
        """Gera token para usuário admin com TTL de 24h.

        Args:
            admin_id: ID do usuário admin no banco.
            role: AdminRole (ex: 'admin_master', 'vendedor').

        Returns:
            JWTToken com metadados de expiração.
        """
        expires_at = datetime.now(timezone.utc) + timedelta(
            hours=settings.JWT_ADMIN_EXPIRE_HOURS
        )
        payload = {
            "sub": admin_id,
            "role": role,
            "iss": "strema-admin",
            "exp": int(expires_at.timestamp()),
            "iat": int(datetime.now(timezone.utc).timestamp()),
        }
        token = jwt.encode(
            payload,
            settings.JWT_SECRET_ADMIN,
            algorithm=settings.JWT_ALGORITHM,
        )
        return JWTToken(
            value=token,
            subject=admin_id,
            expires_at=expires_at,
            token_type="access",
        )

    def create_customer_token(self, customer_id: str) -> JWTToken:
        """Gera token para customer com TTL de 30 dias.

        Args:
            customer_id: ID do customer no banco.

        Returns:
            JWTToken com metadados de expiração.
        """
        expires_at = datetime.now(timezone.utc) + timedelta(
            days=settings.JWT_CUSTOMER_EXPIRE_DAYS
        )
        payload = {
            "sub": customer_id,
            "iss": "strema-customer",
            "exp": int(expires_at.timestamp()),
            "iat": int(datetime.now(timezone.utc).timestamp()),
        }
        token = jwt.encode(
            payload,
            settings.JWT_SECRET_CUSTOMER,
            algorithm=settings.JWT_ALGORITHM,
        )
        return JWTToken(
            value=token,
            subject=customer_id,
            expires_at=expires_at,
            token_type="access",
        )

    # ------------------------------------------------------------------
    # Validação
    # ------------------------------------------------------------------

    def decode_admin_token(self, token: str) -> dict:
        """Decodifica e valida token admin.

        Raises:
            jwt.ExpiredSignatureError: Token vencido.
            jwt.InvalidSignatureError: Assinatura inválida (ex: token customer).
            jwt.PyJWTError: Qualquer outro erro de JWT.
        """
        return jwt.decode(
            token,
            settings.JWT_SECRET_ADMIN,
            algorithms=[settings.JWT_ALGORITHM],
            options={"require": ["sub", "exp", "iat", "iss", "role"]},
            issuer="strema-admin",
        )

    def decode_customer_token(self, token: str) -> dict:
        """Decodifica e valida token customer.

        Raises:
            jwt.ExpiredSignatureError: Token vencido.
            jwt.InvalidSignatureError: Assinatura inválida (ex: token admin).
            jwt.PyJWTError: Qualquer outro erro de JWT.
        """
        return jwt.decode(
            token,
            settings.JWT_SECRET_CUSTOMER,
            algorithms=[settings.JWT_ALGORITHM],
            options={"require": ["sub", "exp", "iat", "iss"]},
            issuer="strema-customer",
        )
