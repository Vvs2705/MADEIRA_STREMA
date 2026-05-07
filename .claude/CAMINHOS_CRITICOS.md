# Caminhos Críticos — O que QUALQUER IA Deve Ler Antes de Agir

**Ordem de leitura**: Essencial → Importante → Referência  
**Tempo estimado**: 5-10 minutos para leitura completa

---

## 🔴 ESSENCIAL (Ler SEMPRE antes de qualquer ação)

### 1. **Instruções do Projeto**
- **Caminho**: `.claude/CLAUDE.md`
- **Contém**: Stack, estrutura, padrões, agentes disponíveis, workflow
- **Ação**: LER PRIMEIRO

### 2. **Memória da Sessão**
- **Caminho**: `.claude/MEMORY.md`
- **Contém**: Status atual, o que foi feito, o que falta, padrões implementados
- **Ação**: LER SEGUNDO (entender contexto)

### 3. **Status do Projeto**
- **Caminho**: `C:\Users\VINICIUS\Videos\MEUS PROJETOS\MINHA MENTE\02-projetos-ativos\strema.md`
- **Contém**: Timeline, semanas completas vs. em progresso, métricas
- **Ação**: LER TERCEIRO (saber em que semana estamos)

### 4. **Configuração de Ambiente**
- **Backend**: `backend/.env.example` (variáveis necessárias)
- **Frontend**: `frontend/.env.local.example` (variáveis necessárias)
- **Contém**: O que cada env var faz
- **Ação**: Consultar antes de adicionar nova feature que precisa de config

---

## 🟠 IMPORTANTE (Ler conforme a tarefa)

### Backend (Python/FastAPI)

#### Arquitetura & Padrões
- `backend/app/core/config.py` — Settings centralizadas, validação Pydantic
- `backend/app/domain/` — Entities, Value Objects, Repositories (interfaces)
- `backend/app/infrastructure/` — Implementações de repositories, adapters, DB models
- `backend/app/application/services/` — Business logic (use cases)
- `backend/app/application/dtos/` — Schemas de request/response (Pydantic v2)

#### Segurança
- `backend/app/infrastructure/auth/jwt_service.py` — JWT generation/validation
- `backend/app/infrastructure/auth/password_hasher.py` — Bcrypt hashing
- `backend/app/infrastructure/auth/google_oauth_service.py` — Google OAuth flow
- `backend/app/infrastructure/auth/dependencies.py` — FastAPI dependency injection (get_current_customer, get_current_admin)

#### Integrações Externas
- `backend/app/infrastructure/external/stripe_adapter.py` — Stripe API wrapper
- `backend/app/infrastructure/external/melhor_envio_adapter.py` — Melhor Envio API wrapper
- `backend/app/application/services/stripe_service.py` — Payment orchestration (idempotency)
- `backend/app/application/services/freight_service.py` — Freight calculation + caching
- `backend/app/application/services/resend_service.py` — Email sending (templates)

#### API Routes
- `backend/app/api/quotations.py` — Quotation endpoints
- `backend/app/api/orders.py` — Order endpoints
- `backend/app/api/payments.py` — Payment endpoints
- `backend/app/api/v1/freight.py` — Freight endpoints
- `backend/app/api/admin.py` — Admin endpoints (approval, reports, user management)
- `backend/app/api/webhooks.py` — Stripe webhook handler

#### Database
- `backend/alembic/` — Migrations
- `backend/app/infrastructure/database/models.py` — SQLAlchemy models
- `backend/app/infrastructure/database/session.py` — Async session + engine

#### Tests
- `backend/tests/conftest.py` — Fixtures (in-memory SQLite, mocks)
- `backend/tests/integration/api/` — Integration tests
- `backend/tests/unit/domain/` — Domain logic tests

### Frontend (Next.js/TypeScript)

#### Arquitetura & Padrões
- `frontend/app/layout.tsx` — Root layout
- `frontend/app/(customer)/` — Customer-facing pages
- `frontend/app/(admin)/` — Admin pages (dashboard, quotations, orders, reports)
- `frontend/lib/api-client.ts` — Axios instance com JWT interceptor

#### Componentes
- `frontend/components/ui/` — shadcn/ui components (button, input, card, etc.)
- `frontend/components/` — Custom components (quotation-form, payment-form, etc.)
- `frontend/components/admin/` — Admin-specific components (sidebar, table, status-badge, etc.)

#### Hooks (State + API)
- `frontend/hooks/use-auth.ts` — Auth state (JWT, user)
- `frontend/hooks/use-quotation.ts` — Quotation operations
- `frontend/hooks/use-orders.ts` — Order operations
- `frontend/hooks/use-admin-quotations.ts` — Admin quotations fetch
- `frontend/hooks/use-admin-orders.ts` — Admin orders fetch
- `frontend/hooks/use-admin-reports.ts` — Admin reports fetch

#### Validation
- `frontend/lib/validators.ts` — Zod schemas

#### Tests
- `frontend/tests/setup.ts` — Vitest + Testing Library config
- `frontend/tests/e2e/` — E2E tests
- `frontend/components/__tests__/` — Component tests

---

## 🟡 REFERÊNCIA (Consultar conforme necessário)

### Documentação
- `docs/ARQUITETURA_STREMA_MVP.md` — Design arquitetural detalhado
- `docs/ANALISE_COMPETITIVA_STREMA.md` — Competitive analysis
- `docs/MAPA_ESTRATEGICO_STREMA.md` — Business strategy

### Configuração
- `backend/.env` — Variáveis de ambiente (DEV apenas)
- `backend/requirements.txt` — Python dependencies
- `backend/pytest.ini` — Pytest config
- `frontend/package.json` — Node dependencies
- `frontend/tsconfig.json` — TypeScript config
- `frontend/tailwind.config.ts` — Tailwind config

### Git
- `README.md` — Project overview
- `.gitignore` — Files to ignore
- Commits recentes (git log) — Ver o que foi feito

---

## 📋 Checklist Antes de Iniciar Qualquer Tarefa

### ✅ Setup Básico
- [ ] Li `.claude/CLAUDE.md` (instruções do projeto)
- [ ] Li `.claude/MEMORY.md` (status atual)
- [ ] Consultei `strema.md` (em que semana estamos?)

### ✅ Se for Backend
- [ ] Li `backend/app/core/config.py` (variáveis de env)
- [ ] Entendi a estrutura Domain → Application → Infrastructure → API
- [ ] Consultei `backend/app/domain/` para ver padrões de entities/services
- [ ] Se for integração externa, li o adapter correspondente (stripe, melhor envio, resend)
- [ ] Se for teste, verifiquei `backend/tests/conftest.py` para fixtures

### ✅ Se for Frontend
- [ ] Li `.env.local.example` (variáveis necessárias)
- [ ] Entendi a estrutura de rotas: (customer), (admin), (auth)
- [ ] Consultei `frontend/lib/api-client.ts` (como fazer requests)
- [ ] Consultei hooks correspondentes para a feature
- [ ] Se for validação, verificou `frontend/lib/validators.ts`

### ✅ Se for Adicionar Feature Nova
- [ ] Consultei `strema.md` — planning autorizado para essa feature?
- [ ] Entendi o flow completo: Backend endpoints → Frontend pages → Tests
- [ ] Criei DTO + service + endpoint + hook + page
- [ ] Escrevi testes (integration + E2E)

### ✅ Se for Fazer Deploy
- [ ] Verifiquei Railway env vars estão corretos
- [ ] Verifiquei Vercel env vars estão corretos
- [ ] Rodei smoke tests localmente
- [ ] Stripe webhook apontando para produção

---

## 🚨 Coisas CRÍTICAS a Não Fazer

### ❌ NUNCA
- Commitar `.env` com secrets reais
- Usar `print()` em produção (use logging)
- Fazer SQL raw com interpolação de string (usar ORM)
- Retornar HTTPException em domain/services layers
- Armazenar senha de cliente (apenas hash)
- Logar senhas ou tokens
- Fazer requisições síncronas em async context
- Usar `any` em TypeScript
- Validar input apenas no frontend (sempre validar no backend)
- Fazer commit sem ler os comentários do projeto

---

## 📞 Quando Não Sabe O Que Fazer

### Procure em:
1. `.claude/CLAUDE.md` → responsabilidades dos agentes
2. `.claude/MEMORY.md` → padrões já implementados
3. Arquivo correspondente na estrutura (se for backend, olha um service existente)
4. `strema.md` → ver se a feature já foi autorizada/planejada
5. Git history → `git log --oneline` para ver padrão de commits

### Exemplo:
- **Preciso adicionar um novo endpoint?** → Consulte `backend/app/api/quotations.py`
- **Preciso criar um hook React?** → Consulte `frontend/hooks/use-quotation.ts`
- **Preciso fazer testes?** → Consulte `backend/tests/conftest.py` e `frontend/tests/setup.ts`
- **Preciso validar dados?** → Consulte `backend/app/application/dtos/` e `frontend/lib/validators.ts`

---

## 🔄 Ordem de Leitura Recomendada por Tarefa

### Task: "Implementar novo endpoint"
1. `.claude/CLAUDE.md` (padrão geral)
2. `backend/app/api/quotations.py` (exemplo de endpoint)
3. `backend/app/application/dtos/` (exemplo de DTO)
4. `backend/app/application/services/quotation_service.py` (exemplo de service)
5. `backend/app/infrastructure/auth/dependencies.py` (se precisa auth)

### Task: "Criar página admin nova"
1. `.claude/CLAUDE.md` (padrão geral)
2. `frontend/app/(admin)/layout.tsx` (estrutura do admin)
3. `frontend/app/(admin)/quotations/page.tsx` (exemplo de página)
4. `frontend/components/admin/` (componentes reutilizáveis)
5. `frontend/hooks/use-admin-*.ts` (hooks correspondentes)

### Task: "Escrever testes"
1. `.claude/CLAUDE.md` (diretrizes de teste)
2. `backend/tests/conftest.py` (fixtures disponíveis)
3. `backend/tests/integration/api/test_stripe_payment_flow.py` (exemplo integration test)
4. `frontend/tests/setup.ts` (setup do vitest)
5. `frontend/components/__tests__/quotation-form.test.tsx` (exemplo component test)

---

## 📌 Leitura Rápida (Se Pressa)

**Absoluto mínimo** (3 minutos):
1. `.claude/CLAUDE.md` — Stack + estrutura
2. `.claude/MEMORY.md` — O que foi feito
3. O arquivo correspondente à sua tarefa (see "Ordem de Leitura")

**Bom** (5-10 minutos):
- Tudo acima +
- Arquivo de exemplo relacionado à sua tarefa

**Ideal** (10-15 minutos):
- Tudo acima +
- Todos os arquivos da seção 🟠 IMPORTANTE que correspondem à sua tarefa
