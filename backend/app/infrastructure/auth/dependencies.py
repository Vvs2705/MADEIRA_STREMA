"""Dependências FastAPI para autenticação e autorização.

Padrão de uso:
    @router.post("/admin/quotations/{id}/approve")
    async def approve(admin = Depends(require_admin_role(AdminRole.ADMIN))):
        ...

Hierarquia de roles:
    ADMIN_MASTER > ADMIN > VENDEDOR
    GERENTE_PRODUCAO e GERENTE_LOGISTICA são roles funcionais independentes.
    ADMIN_MASTER tem acesso a tudo.
"""

from enum import Enum

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import settings

_bearer = HTTPBearer(auto_error=True)


class AdminRole(str, Enum):
    ADMIN_MASTER = "admin_master"
    ADMIN = "admin"
    VENDEDOR = "vendedor"
    GERENTE_PRODUCAO = "gerente_producao"
    GERENTE_LOGISTICA = "gerente_logistica"


# Set de roles que cada role pode exercer.
# Ou seja: se required_role está no set do user_role, a operação é permitida.
_ROLE_PERMISSIONS: dict[AdminRole, set[AdminRole]] = {
    AdminRole.ADMIN_MASTER: set(AdminRole),  # acesso total
    AdminRole.ADMIN: {AdminRole.ADMIN, AdminRole.VENDEDOR},
    AdminRole.VENDEDOR: {AdminRole.VENDEDOR},
    AdminRole.GERENTE_PRODUCAO: {AdminRole.GERENTE_PRODUCAO},
    AdminRole.GERENTE_LOGISTICA: {AdminRole.GERENTE_LOGISTICA},
}


def _verify_admin_token(token: str) -> dict:
    """Decodifica e valida token admin. Levanta HTTPException em caso de falha."""
    try:
        return jwt.decode(
            token,
            settings.JWT_SECRET_ADMIN,
            algorithms=[settings.JWT_ALGORITHM],
            options={"require": ["sub", "exp", "iat", "iss", "role"]},
            issuer="strema-admin",
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expirado. Faça login novamente.",
        )
    except (jwt.InvalidSignatureError, jwt.DecodeError, jwt.InvalidIssuerError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido.",
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Falha na autenticação.",
        )


def _verify_customer_token(token: str) -> dict:
    """Decodifica e valida token customer. Levanta HTTPException em caso de falha."""
    try:
        return jwt.decode(
            token,
            settings.JWT_SECRET_CUSTOMER,
            algorithms=[settings.JWT_ALGORITHM],
            options={"require": ["sub", "exp", "iat", "iss"]},
            issuer="strema-customer",
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sessão expirada. Faça login novamente.",
        )
    except (jwt.InvalidSignatureError, jwt.DecodeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido.",
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Falha na autenticação.",
        )


def require_admin_role(required_role: AdminRole):
    """Factory: retorna dependência FastAPI que verifica role mínimo de admin.

    Uso:
        async def my_endpoint(admin = Depends(require_admin_role(AdminRole.ADMIN))):
            admin_id = admin["sub"]
            role = admin["role"]
    """

    async def _dependency(
        credentials: HTTPAuthorizationCredentials = Depends(_bearer),
    ) -> dict:
        payload = _verify_admin_token(credentials.credentials)

        try:
            user_role = AdminRole(payload["role"])
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Role desconhecido no token.",
            )

        if required_role not in _ROLE_PERMISSIONS.get(user_role, set()):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Permissão insuficiente para esta operação.",
            )

        return payload

    return _dependency


async def get_current_customer(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
) -> dict:
    """Dependência para endpoints customer autenticados.

    Uso:
        async def my_endpoint(customer = Depends(get_current_customer)):
            customer_id = customer["sub"]
    """
    return _verify_customer_token(credentials.credentials)
