# 🪵 Madeireira Strema — E-commerce + Gestão de Pedidos

Sistema de cotação instantânea e gestão de pedidos para fornecedora de paletes.

**Diferencial**: Cotação <1 min vs. 24-72h dos concorrentes.

---

## 🚀 Status

- **Fase**: 1 — Design & Validation ✅ 100%
- **Próximo**: Phase 2 — Implementation (Week 1-8)
- **Deploy**: Planejado para Week 8 (Vercel + Railway)

---

## 📁 Estrutura

```
Strema/
├── backend/                  # FastAPI + SQLAlchemy + PostgreSQL
├── frontend/                 # Next.js 14 + TypeScript + Tailwind
├── docs/                     # Documentação técnica
└── .claude/CLAUDE.md         # Guia do projeto + agentes
```

---

## ⚡ Quick Start

### Backend
```bash
cd backend
python -m venv venv
source venv/Scripts/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

---

## 📚 Documentação

- **`.claude/CLAUDE.md`** ← Leia primeiro! (instruções, agentes, padrões de código)
- **`docs/ARQUITETURA_STREMA_MVP.md`** (blueprint completo)
- **Obsidian**: `MINHA MENTE/02-projetos-ativos/strema.md` (status, progresso)

---

## 🔗 Links Importantes

### Arquivos Externos
- **Arquitetura MVP**: `C:\Users\VINICIUS\Downloads\ARQUITETURA_STREMA_MVP.md`
- **Análise Competitiva**: `C:\Users\VINICIUS\Downloads\ANALISE_COMPETITIVA_STREMA.md`
- **Mapa Estratégico**: `C:\Users\VINICIUS\Downloads\MAPA_ESTRATEGICO_STREMA.md`

### Plataformas
- **Railway** (backend): https://railway.app
- **Vercel** (frontend): https://vercel.com
- **Stripe** (payments): https://dashboard.stripe.com

---

## 🏗️ Arquitetura (Backend)

**Clean Architecture** com **DDD**:
- **Domain Layer**: Entities + Value Objects
- **Application Layer**: Use Cases + Services
- **Infrastructure Layer**: Repositories + External APIs
- **API Layer**: FastAPI Routes

## 📱 Frontend (Next.js)

**App Router** com **TypeScript**:
- `(customer)` — Quotação, pedidos, checkout
- `(admin)` — Dashboard, aprovações, gestão

---

## 🔐 Segurança

- ✅ Google OAuth 2.0 (customer login)
- ✅ JWT (admin auth, TTL 24h)
- ✅ Pydantic v2 + Zod (validação)
- ✅ Stripe webhook (idempotente)
- ✅ Rate limiting (100 req/h)
- ✅ CORS restrito (frontend origin only)

---

## 🗺️ Timeline (8 semanas)

| Week | Backend | Frontend | Testes |
|------|---------|----------|--------|
| 1 | Domain + DB | Setup + Auth | — |
| 2 | Repos + Use Cases | Forms | Unit tests |
| 3 | APIs quotation/order | FreightCalc | Integration |
| 4 | Stripe integration | Payment form | E2E |
| 5 | Melhor Envio API | Order history | — |
| 6 | Resend email | Admin dashboard | Code review |
| 7 | Admin endpoints | User mgmt | Load tests |
| 8 | Bug fixes | Deploy | Final QA |

**MVP pronto**: Final de semana 8 ✅

---

## 👥 Multi-Agentes

Agentes disponíveis em `~/.claude/agents/`:

```
backend-developer   → APIs, database, business logic
frontend-developer  → Components, pages, forms
test-writer        → pytest + Vitest
code-reviewer      → PR validation
architect          → Complex decisions
security-pentester → Auth, payments
```

**Como usar**:
```
"use o agente backend-developer para implementar X"
"use o agente frontend-developer para criar Y"
```

---

## 📊 Integrações Externas

- **Stripe**: Pagamentos (PIX, boleto, cartão)
- **Melhor Envio**: Cálculo de frete real-time
- **Resend**: Email transacional
- **Google OAuth**: Login com Gmail (free)

---

## 🎯 Próximo Passo

→ Acionar **backend-developer** + **frontend-developer** para **Week 1**

---

## 📞 Contato

**Projeto**: Madeireira Strema  
**Owner**: Vinicius  
**Status**: Phase 1 Design ✅ → Phase 2 Implementation 🚧
