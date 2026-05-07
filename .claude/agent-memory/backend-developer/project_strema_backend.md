---
name: Strema Backend — Estado dos Serviços
description: Serviços de application layer implementados no backend Strema e seus padrões
type: project
---

Week 6 do Phase 2 em progresso. Serviços implementados em `backend/app/application/services/`:

- `stripe_service.py` — PaymentIntent, webhook, refund (com StripeClient Protocol)
- `resend_service.py` — Emails transacionais (com ResendClient Protocol)
- `quotation_service.py`, `order_service.py`, `payment_service.py`, `freight_service.py`, `auth_service.py`, `pricing_service.py`

**Week 6 — Admin Dashboard (implementado 2026-05-07):**
- `backend/app/api/admin.py` — 11 endpoints admin protegidos por JWT
- `backend/app/application/dtos/admin_dtos.py` — DTOs de quotações, orders, reports e users

**Atenção — Divergência de AdminRole:**
O `dependencies.py` usa `AdminRole` com valores `admin_master | admin | vendedor | gerente_producao | gerente_logistica` (para JWT/RBAC).
O `domain/entities/admin_user.py` usa `AdminRole` com `super_admin | admin | operator` (para persistência).
O mapeamento entre eles está em `_JWT_ROLE_TO_DOMAIN_ROLE` no `admin.py`.

**Why:** Arquitetura sólida com Protocol para cada serviço externo, garantindo testabilidade sem dependência de SDK.

**How to apply:** Todo novo serviço externo deve seguir o padrão Protocol + Service visto em stripe_service.py. Nenhum HTTPException no domain ou application layer. Para endpoints admin, sempre checar qual AdminRole enum usar (JWT vs domínio).
