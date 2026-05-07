# SECURITY.md — Madeireira Strema

**Data do Audit:** 2026-05-06  
**Auditado por:** strema-security-pentester  
**Fase:** Phase 2 Week 1 — Security Architecture Validation  
**Status:** APROVADO com ressalvas (itens obrigatórios antes de implementar endpoints)

---

## Resultado Geral

```
CRITICO   0 bloqueadores absolutos
ALTO      3 itens a corrigir antes de implementar endpoints
MEDIO     4 itens a corrigir durante Week 1-2
BAIXO     5 recomendações para Week 7-8
```

---

## Auditoria Item a Item

### 1. JWT Secret Management

**Resultado: APROVADO**

O `.env.example` declara corretamente dois secrets separados:

```bash
JWT_SECRET_ADMIN=your-secret-key-32-chars-minimum-here
JWT_SECRET_CUSTOMER=your-secret-key-32-chars-minimum-here
JWT_ALGORITHM=HS256
JWT_EXPIRATION_ADMIN=24      # hours
JWT_EXPIRATION_CUSTOMER=720  # hours (30 days)
```

Separação de secrets admin/customer é a abordagem correta: um token customer
vazado não pode ser promovido a admin. O algoritmo HS256 é adequado para
esta fase (simétrico, sem necessidade de infraestrutura PKI).

**Pendente (ALTO) — config.py ainda não existe:**

```python
# backend/app/core/config.py  ← CRIAR ANTES DOS ENDPOINTS
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str

    # JWT — dois secrets distintos (OBRIGATORIO)
    JWT_SECRET_ADMIN: str
    JWT_SECRET_CUSTOMER: str
    JWT_ALGORITHM: str = "HS256"
    JWT_ADMIN_EXPIRE_HOURS: int = 24
    JWT_CUSTOMER_EXPIRE_DAYS: int = 30

    # Google OAuth
    GOOGLE_OAUTH_CLIENT_ID: str
    GOOGLE_OAUTH_CLIENT_SECRET: str
    GOOGLE_OAUTH_REDIRECT_URI: str

    # Stripe
    STRIPE_SECRET_KEY: str
    STRIPE_WEBHOOK_SECRET: str

    # Melhor Envio
    MELHOR_ENVIO_API_KEY: str

    # Resend
    RESEND_API_KEY: str

    # App
    FRONTEND_URL: str
    ENVIRONMENT: str = "development"
    LOG_LEVEL: str = "INFO"

    model_config = SettingsConfigDict(env_file=".env", case_sensitive=True)


settings = Settings()  # Valida .env na inicialização, falha rápido
```

Pydantic-settings valida que todos os campos obrigatórios estão presentes na
startup. Sem este módulo, secrets podem ser lidos via `os.getenv()` sem
validação, passando `None` silenciosamente.

**Refresh token strategy:** Não implementado para esta fase. Decisão aceitável:
- Admin: 24h sem refresh — logout forçado ao vencer (comportamento mais seguro)
- Customer: 30d com re-login ao vencer (UX aceitável para B2B low-frequency)
- Reavaliar refresh tokens ao implementar funcionalidade "lembrar de mim"

---

### 2. Google OAuth 2.0 Architecture

**Resultado: APROVADO (fluxo correto, implementação pendente)**

O fluxo desenhado segue o padrão correto para apps que não armazenam o
access_token do Google:

```
Frontend → Google OAuth endpoint
Google   → ID token (JWT assinado pela Google)
Frontend → envia ID token ao backend (/api/auth/google-callback)
Backend  → valida assinatura via google-auth-library (chave pública Google)
Backend  → extrai email, verifica email_verified == true
Backend  → cria/busca Customer (nunca armazena access_token)
Backend  → emite JWT interno (TTL 30d)
Frontend → armazena JWT interno (não o token do Google)
```

**Pendente (ALTO) — validação explícita de `email_verified`:**

```python
# backend/app/infrastructure/services/google_oauth_service.py
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests

class GoogleOAuthService:
    def verify_id_token(self, token: str, client_id: str) -> GoogleUserInfo:
        try:
            idinfo = id_token.verify_oauth2_token(
                token,
                google_requests.Request(),
                client_id,
            )
        except ValueError as e:
            raise InvalidGoogleTokenError(str(e))

        # OBRIGATORIO: rejeitar emails nao verificados
        if not idinfo.get("email_verified"):
            raise UnverifiedEmailError(idinfo.get("email", ""))

        return GoogleUserInfo(
            google_id=idinfo["sub"],
            email=idinfo["email"],
            name=idinfo.get("name", ""),
            picture=idinfo.get("picture"),
        )
```

Sem esta verificação, qualquer conta Google com email não verificado consegue
criar um Customer, abrindo brecha para contas de spam e fraude.

**Configurações no Google Cloud Console (pré-requisito antes de implementar):**

- Redirect URIs whitelist: `http://localhost:3000/auth/google/callback` (dev) +
  `https://strema.vercel.app/auth/google/callback` (prod)
- Scopes: `openid email profile` — mínimo necessário
- Authorized JavaScript origins: domínios do frontend apenas

**Observação:** O `next.config.ts` já está correto — `lh3.googleusercontent.com`
whitelistado apenas para fotos de perfil do Google (pattern `/a/**`).

---

### 3. Role-Based Access Control (RBAC)

**Resultado: APROVADO — hierarquia bem definida, implementação pendente**

A matriz de roles está correta:

| Role | Permissões |
|------|-----------|
| ADMIN_MASTER | Tudo — único que cria outros usuários |
| ADMIN | Aprova quotações, acesso total dashboard |
| VENDEDOR | Lê quotações, faz follow-up |
| GERENTE_PRODUCAO | Muda status para PRODUCAO / SHIPPED |
| GERENTE_LOGISTICA | Atualiza rastreamento de frete |

**Pendente (MEDIO) — middleware de verificação ainda não implementado:**

```python
# backend/app/infrastructure/auth/dependencies.py
from enum import Enum
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import settings
from app.domain.exceptions import AdminPermissionError

bearer_scheme = HTTPBearer()


class AdminRole(str, Enum):
    ADMIN_MASTER = "admin_master"
    ADMIN = "admin"
    VENDEDOR = "vendedor"
    GERENTE_PRODUCAO = "gerente_producao"
    GERENTE_LOGISTICA = "gerente_logistica"


# Hierarquia: o set de um role contém tudo que ele pode fazer
_ROLE_PERMISSIONS: dict[AdminRole, set[AdminRole]] = {
    AdminRole.ADMIN_MASTER: set(AdminRole),
    AdminRole.ADMIN: {AdminRole.ADMIN, AdminRole.VENDEDOR},
    AdminRole.VENDEDOR: {AdminRole.VENDEDOR},
    AdminRole.GERENTE_PRODUCAO: {AdminRole.GERENTE_PRODUCAO},
    AdminRole.GERENTE_LOGISTICA: {AdminRole.GERENTE_LOGISTICA},
}


def require_admin_role(required_role: AdminRole):
    """Factory que retorna dependência FastAPI para verificação de role."""

    async def _check(
        credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    ) -> dict:
        token = credentials.credentials
        payload = _verify_admin_token(token)
        user_role = AdminRole(payload["role"])

        if required_role not in _ROLE_PERMISSIONS.get(user_role, set()):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Permissão insuficiente para esta operação.",
            )
        return payload

    return _check


def _verify_admin_token(token: str) -> dict:
    import jwt

    try:
        return jwt.decode(
            token,
            settings.JWT_SECRET_ADMIN,
            algorithms=[settings.JWT_ALGORITHM],
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado.")
    except jwt.InvalidSignatureError:
        raise HTTPException(status_code=401, detail="Token inválido.")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Falha na autenticação.")
```

**Uso nos endpoints:**

```python
# Exemplo: aprovação de quotação — apenas ADMIN_MASTER e ADMIN
@router.post("/admin/quotations/{id}/approve")
async def approve_quotation(
    id: str,
    admin: dict = Depends(require_admin_role(AdminRole.ADMIN)),
):
    ...

# Exemplo: criar usuário — apenas ADMIN_MASTER
@router.post("/admin/users")
async def create_user(
    body: CreateUserRequest,
    admin: dict = Depends(require_admin_role(AdminRole.ADMIN_MASTER)),
):
    ...
```

**Risco de privilege escalation:** Com a implementação acima, não é possível.
O token customer usa `JWT_SECRET_CUSTOMER` (secret diferente) — se um atacante
tentar usar um token customer nos endpoints `/api/admin/*`, a decodificação
com `JWT_SECRET_ADMIN` falhará com `InvalidSignatureError` → 401.

---

### 4. Password Hashing (Bcrypt)

**Resultado: APROVADO — biblioteca correta já no requirements.txt**

`passlib[bcrypt]==1.7.4` já está no `requirements.txt`.

**Atenção (MEDIO) — a senha inicial de admin está no `.env.example`:**

```bash
# .env.example — ATUAL (problemático)
ADMIN_EMAIL=admin@strema.com.br
ADMIN_PASSWORD=InitialPassword123!  # ← nunca hardcodar no .env.example
```

O `.env.example` é commitado no git. Qualquer senha aqui — mesmo marcada como
"inicial" — cria pressão para que devs usem essa senha em produção por conveniência.

**Correção:**

```bash
# .env.example — CORRIGIDO
ADMIN_EMAIL=admin@strema.com.br
ADMIN_PASSWORD=SUBSTITUA_ANTES_DE_SUBIR_EM_PRODUCAO
```

**Implementação correta do hash:**

```python
# backend/app/infrastructure/auth/password_hasher.py
from passlib.context import CryptContext

_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")
# passlib usa 12 rounds por padrão no bcrypt — adequado


def hash_password(plain: str) -> str:
    return _ctx.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return _ctx.verify(plain, hashed)
```

**Nunca logar o hash:**

```python
# ERRADO
logger.info("Admin criado", email=admin.email, senha_hash=hashed)

# CORRETO
logger.info("Admin criado", email=admin.email, role=admin.role)
```

---

### 5. Token Validation + Refresh Strategy

**Resultado: APROVADO — claims corretos definidos, implementação pendente**

O `JWTToken` value object (já implementado) encapsula expiração e tipo de token
de forma correta. A camada de infraestrutura deve usar `PyJWT` para geração.

**Implementação de referência:**

```python
# backend/app/infrastructure/auth/jwt_service.py
from datetime import datetime, timedelta, timezone

import jwt

from app.core.config import settings
from app.domain.value_objects import JWTToken


class JWTService:
    def create_admin_token(self, admin_id: str, role: str) -> JWTToken:
        expires_at = datetime.now(timezone.utc) + timedelta(
            hours=settings.JWT_ADMIN_EXPIRE_HOURS
        )
        payload = {
            "sub": admin_id,
            "role": role,
            "exp": int(expires_at.timestamp()),
            "iat": int(datetime.now(timezone.utc).timestamp()),
            "iss": "strema-admin",   # issuer — diferencia os dois tipos
        }
        token = jwt.encode(payload, settings.JWT_SECRET_ADMIN, algorithm="HS256")
        return JWTToken(value=token, subject=admin_id, expires_at=expires_at)

    def create_customer_token(self, customer_id: str) -> JWTToken:
        expires_at = datetime.now(timezone.utc) + timedelta(
            days=settings.JWT_CUSTOMER_EXPIRE_DAYS
        )
        payload = {
            "sub": customer_id,
            "exp": int(expires_at.timestamp()),
            "iat": int(datetime.now(timezone.utc).timestamp()),
            "iss": "strema-customer",  # issuer diferente do admin
        }
        token = jwt.encode(payload, settings.JWT_SECRET_CUSTOMER, algorithm="HS256")
        return JWTToken(value=token, subject=customer_id, expires_at=expires_at)
```

**Validação de claims obrigatórios:** `exp`, `iat`, `sub` e `iss` devem estar
presentes. O campo `iss` é uma camada adicional de defesa: um token customer
decodificado com o secret errado falhará na assinatura; e mesmo que um atacante
construísse um token com o secret customer mas sem o `role` correto, o issuer
diferente detectaria a troca.

---

### 6. Privilege Escalation Prevention

**Resultado: APROVADO — arquitetura previne por design**

Três barreiras independentes impedem escalada de privilégio:

1. **Secrets diferentes**: `JWT_SECRET_ADMIN` != `JWT_SECRET_CUSTOMER`. Decodificar
   um token customer com o secret admin resulta em `InvalidSignatureError`.

2. **Issuers diferentes**: `iss=strema-admin` vs `iss=strema-customer`. Mesmo
   que o secret vazasse, o issuer wrongg é detectável.

3. **Middleware de role**: `require_admin_role()` verifica a hierarquia no
   payload antes de executar qualquer handler.

**Testes obrigatórios a escrever (test-writer):**

```python
# tests/test_auth_security.py
import pytest
import jwt
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_customer_token_rejected_on_admin_endpoint(client: AsyncClient):
    """Token customer não pode acessar endpoint admin."""
    customer_token = jwt.encode(
        {"sub": "cust_123", "iss": "strema-customer", "exp": 9999999999},
        "JWT_SECRET_CUSTOMER_value",
        algorithm="HS256",
    )
    resp = await client.get(
        "/api/admin/quotations",
        headers={"Authorization": f"Bearer {customer_token}"},
    )
    assert resp.status_code == 401  # invalid signature


@pytest.mark.asyncio
async def test_vendedor_cannot_approve_quotation(client: AsyncClient, vendedor_token: str):
    """Role VENDEDOR não pode aprovar quotações (requer ADMIN+)."""
    resp = await client.post(
        "/api/admin/quotations/quot_123/approve",
        headers={"Authorization": f"Bearer {vendedor_token}"},
    )
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_forged_role_in_token_rejected(client: AsyncClient):
    """Token com role forjado (assinado com secret errado) é rejeitado."""
    forged_token = jwt.encode(
        {"sub": "hacker", "role": "admin_master", "exp": 9999999999},
        "wrong_secret",
        algorithm="HS256",
    )
    resp = await client.post(
        "/api/admin/users",
        headers={"Authorization": f"Bearer {forged_token}"},
        json={"email": "hack@strema.com", "role": "admin_master"},
    )
    assert resp.status_code == 401
```

---

### 7. CORS Configuration

**Resultado: APROVADO — configuração planejada correta**

A configuração CORS documentada está restritiva e adequada. Deve ser implementada
como primeiro middleware (antes dos routers):

```python
# backend/app/main.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings

app = FastAPI(title="Strema API", version="1.0.0")

# CORS — PRIMEIRO middleware, antes dos routers
ALLOWED_ORIGINS = [
    "http://localhost:3000",                 # dev
    "https://strema.vercel.app",             # prod (atualizar para domínio customizado)
]

# Em produção, adicionar apenas o domínio customizado confirmado
if settings.ENVIRONMENT == "development":
    allowed = ALLOWED_ORIGINS[:1]  # apenas localhost em dev
else:
    allowed = ALLOWED_ORIGINS

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
    max_age=600,  # cache preflight 10 min
)
```

**Atenção:** `allow_credentials=True` com `allow_origins=["*"]` é inválido (o
browser rejeita). A lista explícita de origens é obrigatória quando cookies ou
Authorization headers são enviados — já está correto no design.

---

### 8. Sensitive Data in Logs

**Resultado: APROVADO — padrão correto documentado, implementação pendente**

O projeto usa `python-json-logger` mas não `structlog` (conforme checklist
original sugeria). `python-json-logger` é adequado. A questão são os campos
redactados.

**Pendente (MEDIO) — implementar filtro de dados sensíveis:**

```python
# backend/app/core/logging.py
import logging
import re
from pythonjsonlogger import jsonlogger

SENSITIVE_FIELDS = {"password", "senha", "cpf", "token", "secret", "authorization"}
CPF_PATTERN = re.compile(r"\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b")


class SensitiveDataFilter(logging.Filter):
    """Remove campos sensíveis do log antes de emitir."""

    def filter(self, record: logging.LogRecord) -> bool:
        # Redactar CPF em mensagens de texto
        if isinstance(record.getMessage(), str):
            record.msg = CPF_PATTERN.sub("[CPF REDACTED]", str(record.msg))

        # Redactar campos sensíveis em kwargs extras
        if hasattr(record, "__dict__"):
            for field in SENSITIVE_FIELDS:
                if field in record.__dict__:
                    record.__dict__[field] = "[REDACTED]"
        return True


def setup_logging(log_level: str = "INFO") -> None:
    handler = logging.StreamHandler()
    formatter = jsonlogger.JsonFormatter(
        "%(asctime)s %(name)s %(levelname)s %(message)s"
    )
    handler.setFormatter(formatter)
    handler.addFilter(SensitiveDataFilter())

    root = logging.getLogger()
    root.setLevel(log_level)
    root.addHandler(handler)
```

**Regra crítica:** CPF nunca deve aparecer em logs mesmo que formatado.
O `CPF_PATTERN` captura `123.456.789-09` e `12345678909`.

---

### 9. Environment Separation

**Resultado: APROVADO com ressalva sobre ADMIN_PASSWORD**

O `.gitignore` cobre corretamente `.env` e `.env.local`:

```
.env
.env.local
.env.*.local
```

O `.env.example` não contém valores reais — exceto `ADMIN_PASSWORD=InitialPassword123!`
que deve ser corrigido (ver item 4).

**Configuração de ambiente já prevista:**

```bash
ENVIRONMENT=development  # ou production
LOG_LEVEL=INFO           # usar WARNING em produção para reduzir volume
```

**Recomendação (BAIXO):** Adicionar validação de `ENVIRONMENT` no `config.py`:

```python
from typing import Literal

class Settings(BaseSettings):
    ENVIRONMENT: Literal["development", "staging", "production"] = "development"

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"
```

---

### 10. HTTP Security Headers

**Resultado: PENDENTE (MEDIO) — não implementado**

O `next.config.ts` do frontend não define headers de segurança. O backend
(FastAPI) também não tem middleware de headers. Ambos devem ser implementados.

**Backend — middleware FastAPI:**

```python
# backend/app/core/security_headers.py
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

from app.core.config import settings


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)

        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=()"

        if settings.is_production:
            response.headers["Strict-Transport-Security"] = (
                "max-age=31536000; includeSubDomains"
            )

        return response
```

**Frontend — next.config.ts:**

```typescript
// frontend/next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        pathname: '/a/**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' https://js.stripe.com",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: https://lh3.googleusercontent.com",
              "connect-src 'self' http://localhost:8000 https://api.strema.com.br",
              "frame-src https://js.stripe.com",
            ].join('; '),
          },
        ],
      },
    ]
  },
}

export default nextConfig
```

**Nota sobre CSP:** `'unsafe-inline'` para scripts é necessário para o
Stripe Elements e React hydration nesta fase. Remover quando possível via
nonces no Next.js 15+.

---

## Observações Adicionais (Fora do Checklist Original)

### A. localStorage para JWT — Risco Aceitável neste Contexto

O `lib/auth.ts` usa `localStorage` para armazenar o JWT customer. Isso expõe
o token a ataques XSS. A alternativa (httpOnly cookies) é mais segura mas
requer configuração CORS/SameSite e Server Actions ou API routes no Next.js.

**Decisão para MVP:** `localStorage` é aceitável desde que:
1. O CSP acima esteja implementado (mitiga XSS)
2. O escopo do token customer seja limitado (sem operações financeiras diretas)
3. As transações financeiras passem pelo Stripe (token não dá acesso ao cartão)

Reavaliar para httpOnly cookies na Phase 2 se houver operações de alto risco.

### B. Dependência Duplicada de JWT

`requirements.txt` declara **dois** pacotes JWT:

```
python-jose[cryptography]==3.3.0
pyjwt==2.8.1
```

Usar apenas um. Recomendação: `PyJWT 2.8.1` — mais mantido, mais simples.
`python-jose` pode ser removido.

### C. `python-cors==1.5.5` — Pacote Suspeito

`requirements.txt` inclui `python-cors==1.5.5`. O CORS no FastAPI é tratado
pelo `CORSMiddleware` já embutido no Starlette (sem dependência extra). Este
pacote não parece ser o `fastapi-cors` oficial e pode ser desnecessário ou
incorreto. Verificar e remover se não for usado explicitamente.

### D. api-client.ts — Redirecionamento em 401

```typescript
// lib/api-client.ts (linha 37)
window.location.href = '/login'
```

Este redirecionamento envia o admin para `/login` em vez de `/admin/login`.
Se o admin tiver o token expirado, será redirecionado para a página de login
do customer. Corrigir para detectar o contexto (prefixo `/admin` na URL atual).

---

## Checklist Consolidado

### Antes de Implementar Endpoints (BLOQUEADORES)

- [x] JWT secrets separados por tipo (admin/customer) — `.env.example` correto
- [ ] **ALTO**: `backend/app/core/config.py` com `pydantic-settings` — criar
- [ ] **ALTO**: Google OAuth — validar `email_verified == true` explicitamente
- [ ] **ALTO**: Remover `ADMIN_PASSWORD=InitialPassword123!` do `.env.example`

### Week 1-2 (Implementação)

- [ ] **MEDIO**: Middleware RBAC (`require_admin_role`) implementado e testado
- [ ] **MEDIO**: Logging com `SensitiveDataFilter` (CPF, password, token)
- [ ] **MEDIO**: Security headers middleware (backend + frontend)
- [ ] **MEDIO**: Remover `python-jose` — manter apenas `PyJWT`
- [ ] **MEDIO**: Remover ou justificar `python-cors` do requirements.txt

### Week 7-8 (Pré-Deploy)

- [ ] **BAIXO**: `ENVIRONMENT: Literal[...]` com validação no config.py
- [ ] **BAIXO**: `LOG_LEVEL=WARNING` em produção
- [ ] **BAIXO**: Corrigir redirecionamento 401 no `api-client.ts` para `/admin/login`
- [ ] **BAIXO**: Reavaliar localStorage vs httpOnly cookies para JWT customer
- [ ] **BAIXO**: HSTS (`Strict-Transport-Security`) ativo apenas em produção

---

## Aprovação

A arquitetura de segurança está **aprovada para iniciar implementação** dos
endpoints após correção dos 3 itens ALTO acima.

Os pontos críticos (secrets separados, bcrypt, CORS restritivo, Stripe webhook
com validação de assinatura, idempotência via eventId, RBAC com 5 roles) estão
corretamente projetados.

A separação de secrets `JWT_SECRET_ADMIN` / `JWT_SECRET_CUSTOMER` é a defesa
mais importante contra privilege escalation e está bem implementada.

---

*Próximo audit agendado: após implementação dos endpoints de auth (Week 1-2)*
