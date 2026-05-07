---
name: Strema Backend — Estado dos Serviços
description: Serviços de application layer implementados no backend Strema e seus padrões
type: project
---

Week 4-5 do Phase 2 em progresso. Serviços implementados em `backend/app/application/services/`:

- `stripe_service.py` — PaymentIntent, webhook, refund (com StripeClient Protocol)
- `resend_service.py` — Emails transacionais (com ResendClient Protocol) [implementado 2026-05-07]
- `quotation_service.py`, `order_service.py`, `payment_service.py`, `freight_service.py`, `auth_service.py`, `pricing_service.py`

**Why:** Arquitetura sólida com Protocol para cada serviço externo, garantindo testabilidade sem dependência de SDK.

**How to apply:** Todo novo serviço externo deve seguir o padrão Protocol + Service visto em stripe_service.py e resend_service.py. Nenhum HTTPException no domain ou application layer.
