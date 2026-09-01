# AJUSTES DE DESIGN — Madeira Strema

> Fonte: DESIGN.md (raiz deste repo) + análise compass de 01/07/2026. Objetivo: sair do visual "feito com IA" adotando a fundação shadcn + tokens da V-STACK.
>
> **Nota de fidelidade (divergência vs. compass):** a compass afirmava "Fase 2 (implementação) NÃO iniciada, sem UI implementada". **FALSO no estado real.** O frontend está bastante implementado (24 páginas em `app/`, ~15 componentes + primitivos shadcn em `components/ui/`, hooks, middleware). O problema **não** é "nascer com shadcn" — o shadcn **já existe**. O problema é que a UI foi construída sobre uma **paleta própria verde/madeira** (`#2d5016`, `#5ba82a`, `#c9a876`), com **fontes proibidas** (Inter + Poppins) e **hex literais hardcoded** nos componentes. O trabalho aqui é **RE-TEMATIZAR** (migrar tokens → laranja V-STACK), não criar do zero.

## 1. Estado real do frontend (VERIFICADO neste repo)

Inspeção direta em `MADEIRA_STREMA/frontend/` (ignorando `node_modules/.next`).

| Item | Estado verificado | Fonte |
|---|---|---|
| Framework/build | **Next.js 14** (App Router), TypeScript strict | `package.json` (`next ^14.0.0`), `tsconfig.json` |
| React | **19.2** (`react`/`react-dom` ^19.2.0) — nota: `@types/react` ainda em ^18.2 | `package.json` |
| Tailwind | **v3.4** (não v4) — `tailwind.config.ts` clássico, `@tailwind base/components/utilities` | `tailwind.config.ts`, `app/globals.css` |
| shadcn/ui | **SIM, já instalado.** `components.json` presente; 13 primitivos em `components/ui/` (button, card, badge, input, dialog, select, table, toast, tooltip, alert, label, separator, skeleton) | `components.json`, `components/ui/*` |
| shadcn baseColor | **`slate`** ❌ (DESIGN.md pede `neutral`) | `components.json` |
| shadcn style | **`default`** (DESIGN.md pede `base-nova`) | `components.json` |
| Tokens / globals.css | **Existe, mas com paleta ERRADA.** CSS vars shadcn remapeadas para verde/madeira Strema: `--primary: 97 57% 20%` (#2d5016 verde), `--secondary: 96 59% 41%` (#5ba82a), `--accent: 32 35% 57%` (#c9a876 madeira). Suporta `.dark`. | `app/globals.css` |
| Fonte em uso | **Inter (sans/corpo) + Poppins (heading)** ❌❌ — ambas proibidas pelo DESIGN.md. `body` usa `font-sans` (Inter). | `app/layout.tsx`, `tailwind.config.ts` (`fontFamily.sans=Inter`, `heading=Poppins`) |
| Cor/hex literal | **SIM, presente.** `button.tsx` tem hovers hardcoded `#3a6a1e`, `#4e9424`, `#7a6040`, `#c41e1e`; namespace `strema-*` (cor literal via Tailwind) usado em button/card/badge/input e no showcase | `components/ui/button.tsx` e outros |
| "AI slop" (text-gray-/rounded-2xl/shadow-lg/slate) | 59 ocorrências em 4 arquivos (`admin/status-badge.tsx`, `(showcase)/preview/page.tsx`, `ui/dialog.tsx`, `ui/toast.tsx`) — a maioria concentrada no showcase e no status-badge | Grep |
| Sombra | Tokens locais `shadow-card`/`card-hover` com rgba literal preto (não os `--shadow-sm/glow` da V-STACK) | `tailwind.config.ts` |
| Registry V-STACK (`@vstack/*`) | **NÃO consumido.** Nenhuma referência ao registry compartilhado; primitivos foram gerados localmente pelo shadcn padrão | `components.json`, `package.json` |
| framer-motion / MotionConfig | **NÃO instalado** (ausente do `package.json`) | `package.json` |

**Confirmado:** stack, presença de shadcn, paleta verde/madeira divergente, fontes Inter+Poppins, hex literais, baseColor slate, ausência de registry/framer-motion, UI amplamente implementada.
**Não deu para confirmar (fora do escopo desta auditoria):** se o app efetivamente sobe/builda (a nota da compass diz que "o app ainda não sobe" — tratado na iniciativa comercial, não aqui); paridade visual real das páginas (não renderizado).

## 2. Gap vs. DESIGN.md

O que falta para bater com a marca V-STACK:

1. **Cor primária errada (gap central).** A marca é **laranja `#e05e18`** (ação primária única). O repo usa **verde `#2d5016` + verde vibrante + madeira**. Todos os tokens semânticos (`--primary`, `--secondary`, `--accent`, `--ring`) precisam ser remapeados para os valores do DESIGN.md. Hoje "dois repos renderizam o primário com hex diferentes" → **exatamente o benchmark que reprova a entrega**.
2. **Fonte proibida.** `Inter` (corpo) + `Poppins` (headline) → substituir por **Geist** (corpo) + **Syne** (display) + **JetBrains Mono** (dados). Inter/Poppins como headline é o "AI slop" que o DESIGN.md manda erradicar.
3. **Hex literais + namespace `strema-*`.** Viola a regra de ouro ("zero cor literal"). Os hovers `#3a6a1e` etc. e as classes `bg-strema-primary` precisam virar tokens semânticos (`bg-primary`, `hover:bg-primary/90`).
4. **shadcn desalinhado.** `baseColor: slate` → `neutral`; `style: default` → `base-nova`.
5. **Sombras/raios fora dos tokens V-STACK.** `--radius: 0.5rem` (8px) e sombras rgba pretas locais em vez de `--shadow-sm` (`0 12px 32px rgba(16,21,34,.08)`) / `--shadow-glow`. DESIGN.md pede escala 8/12/18/28 e sombras coloridas com tint do accent.
6. **Registry compartilhado não consumido.** Objetivo do modelo de distribuição é o laranja ser o MESMO em todo lugar via `npx shadcn add @vstack/*`. Aqui os primitivos são cópias locais divergentes.
7. **AI slop residual.** `text-gray-*`, `rounded-2xl`, `shadow-lg` no showcase e status-badge → refatorar aos tokens.

## 3. Ajustes priorizados

| Prio | Ação | Arquivos / áreas | Por quê |
|---|---|---|---|
| **P0** | Remapear as CSS vars shadcn para o laranja V-STACK: `--primary`/`--ring` = accent `#e05e18` (dark `#f07028`), superfícies `--bg/--bg-deep/--bg-card`, texto `--text-1/2/3`, `--border`. Definir também o par `.dark`. | `app/globals.css` | Corrige a divergência central (verde→laranja); é a mudança que faz o repo "bater" com a marca. Mexer só nas vars propaga para todo componente que já usa `hsl(var(--...))`. |
| **P0** | Trocar fontes: remover `Inter`/`Poppins`; adotar **Geist** (sans/corpo), **Syne** (display/`font-heading`) e **JetBrains Mono**. Atualizar `next/font` e `fontFamily`. | `app/layout.tsx`, `tailwind.config.ts` | Inter+Poppins como headline é o marcador nº1 de "feito com IA" que o DESIGN.md proíbe. |
| **P0** | Eliminar hex literais e o namespace `strema-*` nas variantes: `bg-strema-primary`→`bg-primary`, `hover:bg-[#3a6a1e]`→`hover:bg-primary/90`, etc. | `components/ui/button.tsx`, `card.tsx`, `badge.tsx`, `input.tsx` | Regra de ouro: zero cor literal. Sem isso, o remapeamento de tokens do P0 não "pega" nesses componentes (continuam verdes hardcoded). |
| **P1** | Alinhar shadcn: `baseColor: slate`→`neutral`, `style: default`→`base-nova` em `components.json`; reconciliar primitivos com o registry V-STACK (`npx shadcn add @vstack/...`) em vez de cópias locais. | `components.json`, `components/ui/*` | Garante que o primário seja o MESMO do vstack-site e evita reinventar UI por projeto. |
| **P1** | Substituir sombras/raios locais pelos tokens V-STACK: escala de raio 8/12/18/28 e `--shadow-sm`/`--shadow`/`--shadow-glow` (tint do accent). | `tailwind.config.ts`, `app/globals.css` | Profundidade só via tokens; remove sombras pretas rgba genéricas. |
| **P1** | Refatorar AI slop residual (`text-gray-*`, `rounded-2xl`, `shadow-lg`, `slate`) para tokens. | `app/(showcase)/preview/page.tsx`, `components/admin/status-badge.tsx`, `components/ui/dialog.tsx`, `components/ui/toast.tsx` | 59 ocorrências; concentradas — refator barato e de alto sinal. |
| **P1** | Refinar blocos de e-commerce (listagem de produtos, pricing/cotação, PDP, checkout) para o padrão B2B limpo do 21st.dev, refatorados aos tokens. | `app/(customer)/products`, `products/[id]`, `quotation`, `cart`, `checkout` | É o coração do produto (paletes B2B): UI limpa e confiável converte melhor que eye-candy. |
| **P2** | Introduzir os primitivos V-STACK (`Container`, `Section`, `SectionHeader`, `Surface`, `CTASection`) para dar ritmo/consistência às páginas de marketing/institucional. | `app/page.tsx`, layouts customer | Consistência de marca entre repos; evita card-in-card e layout ad-hoc. |
| **P2** | (Opcional/dosado) `framer-motion` + `<MotionConfig reducedMotion="user">` só se houver microinteração com valor. | `app/providers.tsx` | Este produto é B2B/limpo — movimento mínimo; não instalar se não for usar. |

## 4. Ferramentas e dosagem

Espectro deste produto: **Limpo / B2B — sem eye-candy** (paletes). Confiável e direto.

- **shadcn/ui — SEMPRE (fundação).** Já está no repo; o trabalho é realinhar tokens/baseColor/style e, idealmente, consumir do **registry compartilhado da V-STACK** (`@vstack/*`) para o laranja ser único.
- **21st.dev — SIM, é a ferramenta-chave AQUI.** Blocos de e-commerce/pricing/features/PDP e checkout, importados via `npx shadcn add` e **refatorados aos tokens** (nunca deixar cor literal do bloco). É o que o DESIGN.md indica para Strema.
- **Magic UI — com parcimônia.** No máximo um bloco de dados/tabela ou um marquee discreto de logos/parceiros. Nada de bento chamativo ou beams decorativos.
- **Reactbits — NÃO.** Statement pieces (Aurora/Ballpit) são proibidos em produto sério/limpo. Não usar.
- **framer-motion — mínimo.** Só transições sutis (hover/fade), sempre com `MotionConfig reducedMotion="user"`. Nenhum efeito "statement".

## 5. Fase do rollout + gatilho de avanço

- **Fase deste projeto: Fase 3 — "nasce/roda consumindo o registry".** Ressalva de fidelidade: o repo **não está nascendo** — já tem UI. Então, na prática, Fase 3 aqui = **migrar a UI existente para o registry/tokens V-STACK** (re-tematização), não bootstrap.
- **Gatilho de avanço:** só evoluir para refinos de conversão/microinteração (P1/P2 de e-commerce) **depois** que P0 estiver verde: (a) `globals.css` no laranja V-STACK, (b) Geist/Syne no lugar de Inter/Poppins, (c) zero hex literal / zero `strema-*` nas variantes. Token audit e build/lint verdes são o portão.

## 6. Gates e gotchas do repo (não quebrar)

**Comandos de verificação (rodar em `frontend/`):**
```bash
npm run lint        # next lint
npm run type-check  # tsc --noEmit
npm run build       # next build
npm run test        # vitest
```

**Regras inegociáveis / gotchas:**
- **Zero cor/raio/sombra literal.** Nenhum `#hex` avulso, `text-gray-*`, `bg-slate-*`, `rounded-2xl`, `shadow-lg`. Tudo por token semântico.
- **Fonte:** Syne (display) + Geist (corpo) + JetBrains Mono. **Nunca** Inter/Poppins como headline.
- **O laranja `#e05e18` deve ser idêntico ao do vstack-site.** Se divergir, o registry não está sendo consumido — reprovar.
- **Só design/frontend.** Não tocar em `backend/`, `middleware.ts` (auth/JWT), `app/api/*` (Stripe webhook, rotas), `prisma/`, nem `.env*`. A migração é **puramente visual** — não alterar contratos, rotas ou lógica.
- **Tailwind é v3 (não v4).** Não migrar sintaxe para `@theme inline` v4 sem decisão explícita — o vstack usa v4, este repo usa v3; manter compatível ou migrar como tarefa separada e consciente.
- **React 19 com `@types/react` 18:** já é uma inconsistência existente; não introduzir mudanças que dependam de tipos React 19 sem alinhar os types.
- **Anti-padrão a remover (compass):** caminhos Windows locais e referências a Obsidian hardcoded na documentação (`.claude/CLAUDE.md` lista `C:\Users\VINICIUS\Downloads\...` e `MINHA MENTE\...`). Vazamento de contexto local — limpar da documentação versionada (não versionar caminhos de máquina).
- **Preview desktop E mobile** antes de considerar concluído (mobile-first, `100dvh`, safe-area).
- **`prefers-reduced-motion`** respeitado se qualquer motion for adicionado.
