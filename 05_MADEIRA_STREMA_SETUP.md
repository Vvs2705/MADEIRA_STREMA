# 🪵 MADEIRA STREMA — SETUP DE SESSÃO (e-commerce de pallets — em planejamento)

> **Instrução para o agente:** Projeto em fase de PLANEJAMENTO — a missão aqui é sair do zero com o mínimo certo (Ponytail em modo máximo!): catálogo, orçamento/checkout e pagamento. Evite construir plataforma; construa uma loja. Execute em ordem, loop fechado. Pré-requisito: `00_VSTACK_BASE_SETUP.md` aplicado.

## Contexto
- Stack planejada: FastAPI + Next.js + Stripe
- Natureza do negócio: pallets = venda B2B com frete pesado → orçamento sob consulta pode importar tanto quanto checkout direto

## FASE 1 — Decisões antes de código
Discuta e registre com o Vinicius (não assuma):
1. Checkout direto (Stripe) vs. pedido de orçamento (lead) vs. híbrido — pallets costumam ter frete variável por região/volume.
2. Pagamento BR: Stripe cobre cartão e Pix; confirmar se Pix é requisito de lançamento.
3. Catálogo: quantos SKUs? Precisa de admin próprio ou um JSON/planilha resolve o início? (Ponytail: começar simples.)

✅ Verificar: decisões registradas em `docs/decisoes.md`.

## FASE 2 — Bootstrap do projeto
1. Use como referência de estrutura o `fastapi/full-stack-fastapi-template` (auth, CI, docker) — extraindo padrões, não clonando cegamente.
2. Frontend Next.js consumindo o design system: `npx shadcn@latest add @github/Vvs2705/vstack-registry/design-conventions`
3. Para a vitrine, aproveite blocos de e-commerce prontos do ecossistema shadcn (lista curada: https://github.com/birobirobiro/awesome-shadcn-ui — seção e-commerce/storefront) adaptados aos tokens do DESIGN.md.

✅ Verificar: home + página de produto renderizando com dados mock.

## FASE 3 — Stripe MCP + integração de pagamento
1. Conecte o MCP oficial da Stripe para o agente consultar produtos, preços e transações de teste:
```bash
claude mcp add --transport http --scope project stripe https://mcp.stripe.com
```
   (autenticação OAuth na primeira conexão via /mcp)
2. Implemente checkout em MODO TESTE primeiro; webhook de confirmação com verificação de assinatura.
3. Se Pix confirmado na Fase 1: verifique na doc atual da Stripe a disponibilidade de Pix para a conta BR antes de prometer o recurso.

✅ Verificar: compra de teste completa (checkout test-mode → webhook recebido → pedido registrado no banco).

## FASE 4 — Banco e operação
1. Modelo mínimo: produto, pedido, cliente, item_pedido. Nada de "sistema de plugins de catálogo".
2. MCP Postgres read-only (dev):
```bash
claude mcp add --scope project postgres -- npx @henkey/postgres-mcp-server --connection-string "postgresql://mcp_readonly:SENHA@localhost:5432/strema_dev"
```

✅ Verificar: agente descreve o schema; migrations reproduzíveis do zero.

## FASE 5 — Qualidade e registro
1. `/ponytail-review` em TODO diff — este projeto é o teste de estresse da filosofia "menos código".
2. Action `anthropics/claude-code-security-review` no repo.
3. `CLAUDE.md`: decisões da Fase 1, tooling ativo (Stripe MCP, Postgres MCP), regra "webhook sempre com verificação de assinatura", convenção vstack-registry.

## Checklist final
- [ ] Decisões de negócio documentadas
- [ ] Vitrine com design system V-STACK
- [ ] Stripe MCP conectado e checkout test-mode funcionando de ponta a ponta
- [ ] MCP Postgres read-only ativo
- [ ] CLAUDE.md criado e completo
