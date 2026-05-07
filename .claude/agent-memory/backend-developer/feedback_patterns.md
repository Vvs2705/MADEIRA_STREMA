---
name: Padrões validados no Strema
description: Padrões de implementação confirmados pelos arquivos existentes no projeto
type: feedback
---

Padrão Protocol + Service para integrações externas (validado em StripeService e ResendService):

1. Definir Protocol com `async def` e `...` como corpo — não herdar de ABC
2. Constantes de configuração (template IDs, webhooks) como constantes de módulo, não hardcoded nos métodos
3. Logging estruturado com `extra={}` em cada operação (antes e depois do I/O externo)
4. Helper privado `_send()` / `_call()` centraliza try/except — métodos públicos ficam limpos
5. Retornar `{}` em falha ao invés de propagar exceção de infraestrutura
6. Docstrings completos em cada método com Args/Returns/Raises

**Why:** Padrão já consolidado em stripe_service.py. Consistência evita divergência entre adapters.

**How to apply:** Qualquer novo adapter externo (ex: WhatsApp, Slack, S3) deve seguir este padrão.
