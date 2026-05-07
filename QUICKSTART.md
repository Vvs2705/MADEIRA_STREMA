# 🚀 Quick Start — Madeireira Strema

Comece aqui em 5 minutos.

---

## 📋 Pré-requisitos

- **Python 3.10+** — `python --version`
- **Node.js 18+** — `node --version`
- **Git** — `git --version`
- **PostgreSQL** (local ou Railway) — `psql --version`

---

## 🔧 1. Setup Backend (FastAPI)

```bash
cd backend

# Criar virtual env
python -m venv venv

# Ativar venv
source venv/Scripts/activate    # Windows
# ou
source venv/bin/activate         # Mac/Linux

# Instalar dependências
pip install -r requirements.txt

# Criar .env local
cp .env.example .env
# Editar .env com suas chaves (DATABASE_URL, STRIPE_SECRET_KEY, etc)

# Criar database (se local)
createdb strema
# ou no psql: CREATE DATABASE strema;

# Rodar migrations
alembic upgrade head

# Iniciar servidor
python -m uvicorn app.main:app --reload
```

✅ Backend rodando em: **http://localhost:8000**  
📚 API docs em: **http://localhost:8000/docs**

---

## 🎨 2. Setup Frontend (Next.js)

```bash
cd frontend

# Instalar dependências
npm install

# Criar .env.local
cp .env.local.example .env.local
# Editar .env.local com suas chaves (NEXT_PUBLIC_API_URL, etc)

# Iniciar dev server
npm run dev
```

✅ Frontend rodando em: **http://localhost:3000**

---

## 🧪 3. Rodar Testes

### Backend (pytest)
```bash
cd backend
pytest                      # Rodar todos os testes
pytest --cov              # Com coverage
pytest -v                 # Verbose
```

### Frontend (Vitest)
```bash
cd frontend
npm run test              # Rodar testes
npm run test:cov          # Com coverage
npm run test:ui           # UI mode
```

---

## 📁 Estrutura de Pastas

```
Strema/
├── backend/
│   ├── app/
│   │   ├── domain/        ← Entities, Value Objects
│   │   ├── application/   ← Use Cases, Services
│   │   ├── infrastructure/ ← Repositories, APIs
│   │   └── api/           ← FastAPI Routes
│   ├── tests/
│   ├── alembic/
│   ├── main.py
│   ├── requirements.txt
│   └── .env
│
├── frontend/
│   ├── app/
│   │   ├── (customer)/    ← Rotas cliente
│   │   ├── (admin)/       ← Rotas admin
│   │   └── api/           ← API routes (optional)
│   ├── components/        ← React components
│   ├── lib/               ← Utils, API client
│   ├── package.json
│   └── .env.local
│
├── docs/
│   ├── ARQUITETURA.md
│   ├── ANALISE_COMPETITIVA.md
│   └── API.md
│
├── .claude/CLAUDE.md      ← Guia do projeto
├── README.md
└── QUICKSTART.md          ← você está aqui
```

---

## 🎯 Próximas Ações

### ✅ Você completou:
- [x] Phase 1 Design (arquitetura, validação de mercado)
- [x] Projeto criado localmente com estrutura completa
- [x] Documentação setup (CLAUDE.md, README.md)
- [x] Dependências definidas (requirements.txt, package.json)

### 🚧 Próximo (Week 1):
- [ ] Acionar **backend-developer** para:
  - Domain layer (entities, value objects)
  - Database models (SQLAlchemy)
  - Alembic schema + migrations
  
- [ ] Acionar **frontend-developer** para:
  - Setup Next.js 14 App Router
  - Auth pages (Google OAuth + login)
  - Layout structure

---

## 🔑 Variáveis Importantes

### Backend (.env)
```
DATABASE_URL=postgresql://user:password@localhost:5432/strema
STRIPE_SECRET_KEY=sk_test_...
GOOGLE_OAUTH_CLIENT_ID=...
JWT_SECRET_ADMIN=seu-secret-key-aqui
```

### Frontend (.env.local)
```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_STRIPE_PUBLIC_KEY=pk_test_...
NEXT_PUBLIC_GOOGLE_CLIENT_ID=...
```

---

## 📞 Precisa de Ajuda?

1. **Leia `.claude/CLAUDE.md`** — Instruções detalhadas + padrões de código
2. **Consulte `docs/ARQUITETURA.md`** — Blueprint completo do sistema
3. **Check Obsidian** — `MINHA MENTE/02-projetos-ativos/strema.md` (status + progresso)

---

## 🚀 Commands Rápidos

```bash
# Backend
cd backend && python -m uvicorn app.main:app --reload

# Frontend
cd frontend && npm run dev

# Tests
pytest                    # Backend
npm run test             # Frontend

# Build
python -m build          # Backend (if deploying)
npm run build           # Frontend (for Vercel)

# Lint
black .                 # Backend format
npm run lint           # Frontend lint
```

---

**Pronto? Acione os agentes para começar Week 1!** 🎯
