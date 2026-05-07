# Madeireira Strema — Session Memory

**Última atualização**: 2026-05-07 13:30 UTC  
**Fase**: Phase 2 Implementation — Week 1-6 ✅ COMPLETO  
**Status**: Pronto para Week 7-8 (Deploy)

---

## Sessão Atual (Resumo)

### Checkpoint Inicial (95% tokens)
- Week 1-5 design + 50% da implementação completa
- StripeService + webhook prontos
- FreightService + endpoints prontos
- Necessário: ResendService + integration tests + admin dashboard

### Trabalho Realizado Nesta Sessão
- ✅ **ResendService** criado com 4 email templates
- ✅ **5 integration test files** (1547 linhas) para Stripe + Freight workflows
- ✅ **Admin endpoints** (11 rotas) em backend/app/api/admin.py
- ✅ **Admin DTOs** com validação completa
- ✅ **Admin UI** (layout, dashboard, quotations list, shared components)
- ✅ **Admin hooks** (useAdminQuotations, useAdminOrders, useAdminReports, useAdminUsers)
- ✅ **E2E test** para quotation approval workflow

### Commits Realizados
1. `42dc883` — ResendService para emails transacionais
2. `ac0745e` — Integration tests Stripe + Freight (5 files)
3. `4b7ad9d` — Week 4-5 COMPLETO checkpoint
4. `f8a7bb7` — Admin dashboard (endpoints + UI)
5. `94810dd` — Week 6 status update
6. `6f51c00` — E2E test admin approval flow

---

## Arquitetura do Projeto

### Stack
- **Backend**: FastAPI + SQLAlchemy + Pydantic v2 + pytest
- **Frontend**: Next.js 14 + TypeScript + Tailwind + shadcn/ui + Vitest
- **Database**: PostgreSQL (development: SQLite)
- **Auth**: JWT (admin 24h, customer 30d) + Google OAuth 2.0
- **Payments**: Stripe (webhook + idempotency)
- **Logistics**: Melhor Envio API (with cache 1h TTL)
- **Email**: Resend (transactional)
- **Deploy**: Vercel (frontend) + Railway (backend)

### Clean Architecture
```
Domain (entities, value objects, repositories) →
Application (use cases, services, DTOs) →
Infrastructure (repos impl, adapters, DB) →
API (FastAPI routes)
```

---

## Estado Atual do Código

### Week 1-3 ✅ COMPLETO
- Domain layer: 6 entities, 5 value objects, 6 repositories
- SQLAlchemy models com índices críticos
- 6 use cases principais
- Google OAuth + multi-user RBAC (5 roles)
- API endpoints: quotations, orders, payments, auth

### Week 4-5 ✅ COMPLETO
- **StripeService** (create_payment_intent, confirm_payment, handle_webhook with idempotency)
- **Webhook handler** (POST /webhooks/stripe with HMAC validation)
- **FreightService** (calculate_shipping, get_shipping_options, select_shipping with cache)
- **Freight endpoints** (POST /api/v1/freight/calculate, POST /api/v1/orders/{id}/shipping)
- **ResendService** (send_quotation_created, send_quotation_approved, send_payment_confirmed, send_order_shipped)
- **Integration tests**: 5 files covering Stripe flow, Freight, Full E2E, Webhook idempotency, Cache TTL

### Week 6 ✅ ~95% COMPLETO
**Backend:**
- 11 admin endpoints (quotations, orders, reports, users)
- Admin DTOs with validation
- Role-based access control

**Frontend:**
- Admin layout com sidebar
- Dashboard com KPIs
- Quotations list com filtros
- Shared components: DataTable, StatusBadge, ConfirmDialog, KPICard, Sidebar
- Admin hooks (4)
- E2E test para quotation approval

### Week 7-8 🔄 PRÓXIMO
- Role-based middleware finalization
- Remaining admin UI pages (order detail, user management, reports)
- Deploy prep + final QA

---

## Padrões & Convenções

### Backend (Python)
- **Logging**: `logger = logging.getLogger(__name__)` em todo place
- **Exceptions**: Domain exceptions, nunca HTTPException em services/domain
- **Validation**: Pydantic v2 para todos DTOs
- **Async**: `async def` + `await` para tudo I/O
- **Database**: SQLAlchemy ORM, sem SQL raw
- **Testing**: pytest com fixtures em conftest.py

### Frontend (TypeScript/Next.js)
- **Routing**: App Router (never Pages Router)
- **Components**: Server by default, `use client` apenas quando necessário
- **State**: React hooks + React Query for caching
- **Validation**: Zod para forms + API
- **Styling**: Tailwind + shadcn/ui (never inline styles)
- **Testing**: Vitest + Testing Library

---

## Dados Sensíveis (NUNCA em código)

❌ **PROIBIDO**:
- Stripe keys → `.env` (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET)
- JWT secrets → `.env` (JWT_SECRET_ADMIN, JWT_SECRET_CUSTOMER)
- Database URLs → `.env` (DATABASE_URL)
- API keys → `.env` (MELHOR_ENVIO_API_KEY, RESEND_API_KEY, GOOGLE_OAUTH_*)
- Senhas admin → `.env` (ADMIN_PASSWORD)

✅ **OBRIGATÓRIO**:
- `.env` em `.gitignore`
- `.env.example` com placeholders
- Settings via pydantic-settings from `.env`
- Secrets in production via Railway env vars

---

## Segurança Implementada

✅ **JWT**
- Admin: 24h TTL
- Customer: 30d TTL
- HS256 algorithm
- Separate secrets (prevent privilege escalation)

✅ **OAuth**
- Google OAuth 2.0 (email verified)
- Customer can quote without login

✅ **Stripe**
- Webhook signature validation (HMAC)
- Idempotency via stripe_event_id
- Payment Intent + charge tracking

✅ **Password**
- Bcrypt (min 12 rounds)
- Never logged in plain text

✅ **RBAC**
- 5 roles: ADMIN_MASTER, ADMIN, VENDEDOR, GERENTE_PRODUCAO, GERENTE_LOGISTICA
- Middleware validates JWT + role on admin/* routes

✅ **API**
- Rate limiting (100 quotations/hour)
- CORS (allow localhost:3000, strema.vercel.app)
- Input validation (Pydantic + Zod)

---

## Próximos Passos (Week 7-8)

1. **Week 7 (Role Middleware + Remaining Pages)**
   - Backend: get_current_admin dependency with role checks
   - Frontend: Complete order detail, user management, reports pages
   - Tests: E2E tests para admin workflows completos

2. **Week 8 (Deploy + Final QA)**
   - Deploy frontend → Vercel
   - Deploy backend → Railway
   - Final smoke tests
   - Production configuration (Stripe live keys, domain setup, etc.)

---

## Contacts & Resources

**GitHub**: https://github.com/Vvs2705/MADEIRA_STREMA (repositório principal)
**Docs**: C:\Users\VINICIUS\Videos\MEUS PROJETOS\Strema\docs\  
**Status**: C:\Users\VINICIUS\Videos\MEUS PROJETOS\MINHA MENTE\02-projetos-ativos\strema.md  
**Design**: C:\Users\VINICIUS\Downloads\ARQUITETURA_STREMA_MVP.md
