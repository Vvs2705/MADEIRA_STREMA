# Guia de Teste do Checkout com Stripe (Local)

Guia prático para testar o fluxo completo de pagamento em desenvolvimento.

---

## Pre-requisitos

Antes de iniciar, certifique-se de que:

- `npm run dev` esta rodando em `http://localhost:3000`
- O banco de dados tem seed data (rode `npx prisma db seed` se necessario)
- O `.env.local` esta preenchido com as chaves do `.env.local.example`
- A CLI do Stripe esta instalada: `npm install -g stripe` ou via [docs](https://stripe.com/docs/stripe-cli)

---

## Passo a Passo: Checkout Completo

### 1. Fazer login com usuario de teste

```bash
curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "cliente@strema.com.br", "password": "senha123"}' | jq .
```

Salve o `accessToken` retornado. Ele sera usado nos proximos passos.

```bash
TOKEN="eyJhbGciOiJI..."  # cole aqui o accessToken retornado
```

### 2. Verificar produtos disponiveis

```bash
curl -s http://localhost:3000/api/products \
  -H "Authorization: Bearer $TOKEN" | jq '.products[0:3] | .[].id'
```

Anote 2 IDs de produto para adicionar ao carrinho.

### 3. Adicionar 2 produtos ao carrinho

```bash
# Produto 1 — Pallet Euro 120x80cm
curl -s -X POST http://localhost:3000/api/cart/items \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"productId": "<ID_PRODUTO_1>", "quantity": 2}' | jq .

# Produto 2 — Pallet PBR 120x100cm
curl -s -X POST http://localhost:3000/api/cart/items \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"productId": "<ID_PRODUTO_2>", "quantity": 1}' | jq .
```

### 4. Verificar estado do carrinho

```bash
curl -s http://localhost:3000/api/cart \
  -H "Authorization: Bearer $TOKEN" | jq '{items: .cart.items | length, total: .cart.total}'
```

Esperado: `items: 2` e `total` em centavos.

### 5. Ir para o checkout no browser

Abra `http://localhost:3000/checkout` e complete o pagamento com o cartao de teste:

| Campo | Valor |
|-------|-------|
| Numero do cartao | `4242 4242 4242 4242` |
| Data de expiracao | Qualquer data futura (ex: `12/30`) |
| CVC | Qualquer 3 digitos (ex: `123`) |
| CEP de cobranca | Qualquer CEP (ex: `01310-100`) |

**Outros cartoes de teste uteis:**

| Cenario | Numero |
|---------|--------|
| Pagamento recusado | `4000 0000 0000 0002` |
| Requer autenticacao 3DS | `4000 0025 0000 3155` |
| Fundos insuficientes | `4000 0000 0000 9995` |

### 6. Receber o webhook do Stripe

Em um terminal separado, inicie o Stripe CLI para encaminhar eventos localmente:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

O CLI exibira o `STRIPE_WEBHOOK_SECRET` (comeca com `whsec_`). Copie este valor para o `.env.local` e reinicie o servidor.

Apos completar o pagamento no browser, o terminal do Stripe CLI deve mostrar:

```
--> payment_intent.succeeded [evt_...]
<-- [200] POST http://localhost:3000/api/webhooks/stripe
```

### 7. Verificar status do pedido atualizado

```bash
curl -s http://localhost:3000/api/orders \
  -H "Authorization: Bearer $TOKEN" | jq '.orders[0] | {id, status, paidAt}'
```

Esperado: `status: "PROCESSING"` e `paidAt` com timestamp.

---

## Verificar Logs do Webhook

Os logs do webhook aparecem no terminal do `npm run dev`. Procure por:

```
✅ Payment succeeded: { paymentIntentId: "pi_...", orderId: "..." }
✅ Order status updated to PAID: <orderId>
✅ Webhook processed successfully: { eventId: "evt_...", eventType: "payment_intent.succeeded" }
```

Se o webhook nao foi recebido, verifique:

1. O Stripe CLI esta rodando: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`
2. O `STRIPE_WEBHOOK_SECRET` no `.env.local` bate com o exibido pelo CLI
3. O servidor foi reiniciado apos atualizar o `.env.local`

---

## Teste de Rate Limiting

O rate limit de login esta configurado para **5 tentativas por 15 minutos**.

```bash
# Rode o comando abaixo 6 vezes seguidas
for i in $(seq 1 6); do
  echo "Tentativa $i:"
  curl -s -X POST http://localhost:3000/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email": "teste@strema.com.br", "password": "senha_errada"}' \
    | jq -r '.error // "OK"'
done
```

A 6a tentativa deve retornar HTTP 429 com a mensagem `Muitas tentativas de login. Tente novamente em X segundos.`

Em desenvolvimento, o rate limiting usa in-memory (sem Redis). Para testar com Redis real, configure o `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`, e mude temporariamente `NODE_ENV=production` no `.env.local`.

---

## Troubleshooting

**Webhook nao recebido**
- Confirme que o Stripe CLI esta rodando com `stripe listen --forward-to localhost:3000/api/webhooks/stripe`
- Verifique se `STRIPE_WEBHOOK_SECRET` no `.env.local` comeca com `whsec_` e bate com o exibido no CLI
- Reinicie o servidor apos alterar o `.env.local` (`Ctrl+C` + `npm run dev`)

**Rate limiting bloqueando acesso**
- Em desenvolvimento (`NODE_ENV=development`), o Redis e ignorado e o estado fica em memoria
- Reiniciar o servidor (`npm run dev`) reseta o estado in-memory
- Se o Redis estiver configurado e bloqueando, verifique se `UPSTASH_REDIS_REST_URL` esta correto

**CORS error no checkout**
- Confirme que `NEXT_PUBLIC_FRONTEND_URL` no `.env.local` bate com a URL que o browser esta usando (ex: `http://localhost:3000`)
- O `next.config.js` usa esta variavel no header `Access-Control-Allow-Origin`
- Verifique o header na resposta: `curl -I http://localhost:3000/api/cart`

**Order status nao atualizado apos pagamento**
- O webhook precisa ser recebido para atualizar o pedido: confirme os logs do Stripe CLI
- Verifique o log do servidor por `Failed to update order status` com o orderId
- Confirme que o `orderId` existe no banco: `npx prisma studio` > tabela `Order`
- O orderId e passado como metadata no PaymentIntent — verifique em `lib/stripe.ts`

**Erro "STRIPE_SECRET_KEY deve comecar com sk_test_"**
- O `lib/env.ts` valida o formato das chaves no startup
- Certifique-se de usar chaves de TESTE (prefixo `sk_test_` / `pk_test_`) em desenvolvimento
- Nunca usar chaves `sk_live_` em `.env.local`
