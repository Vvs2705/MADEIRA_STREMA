#!/usr/bin/env bash
# =============================================================================
# checkout-flow.sh — Validacao automatizada do fluxo de checkout (Strema)
#
# Uso: bash tests/e2e/checkout-flow.sh
#
# Pre-requisitos:
#   - npm run dev rodando em http://localhost:3000
#   - Banco com seed data (usuario: cliente@strema.com.br / senha123)
#   - curl e jq instalados
# =============================================================================

set -euo pipefail

BASE_URL="http://localhost:3000"
TEST_EMAIL="cliente@strema.com.br"
TEST_PASS="senha123"

# Cores para output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

ok()   { echo -e "${GREEN}[OK]${NC} $1"; }
fail() { echo -e "${RED}[FAIL]${NC} $1"; exit 1; }
info() { echo -e "${YELLOW}[INFO]${NC} $1"; }

# =============================================================================
# 1. Verificar se o servidor esta rodando
# =============================================================================
info "Verificando servidor em $BASE_URL ..."
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL" || echo "000")
if [[ "$HTTP_STATUS" == "000" ]]; then
  fail "Servidor nao responde em $BASE_URL. Rode 'npm run dev' antes de executar este script."
fi
ok "Servidor respondeu com HTTP $HTTP_STATUS"

# =============================================================================
# 2. Login com usuario de teste
# =============================================================================
info "Autenticando com $TEST_EMAIL ..."
LOGIN_RESPONSE=$(curl -s -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\": \"$TEST_EMAIL\", \"password\": \"$TEST_PASS\"}")

TOKEN=$(echo "$LOGIN_RESPONSE" | jq -r '.accessToken // empty')
if [[ -z "$TOKEN" ]]; then
  ERROR_MSG=$(echo "$LOGIN_RESPONSE" | jq -r '.error // "Resposta inesperada"')
  fail "Login falhou: $ERROR_MSG"
fi
ok "Login bem-sucedido. Token JWT obtido."

# =============================================================================
# 3. Buscar ID do primeiro produto disponivel
# =============================================================================
info "Buscando produtos disponiveis ..."
PRODUCTS_RESPONSE=$(curl -s "$BASE_URL/api/products" \
  -H "Authorization: Bearer $TOKEN")

PRODUCT_ID=$(echo "$PRODUCTS_RESPONSE" | jq -r '.products[0].id // empty')
PRODUCT_NAME=$(echo "$PRODUCTS_RESPONSE" | jq -r '.products[0].name // empty')
PRODUCT_ID_2=$(echo "$PRODUCTS_RESPONSE" | jq -r '.products[1].id // empty')
PRODUCT_NAME_2=$(echo "$PRODUCTS_RESPONSE" | jq -r '.products[1].name // empty')

if [[ -z "$PRODUCT_ID" ]]; then
  fail "Nenhum produto encontrado. Execute o seed: npx prisma db seed"
fi
ok "Produto 1: $PRODUCT_NAME ($PRODUCT_ID)"
ok "Produto 2: $PRODUCT_NAME_2 ($PRODUCT_ID_2)"

# =============================================================================
# 4. Adicionar produto 1 ao carrinho (qty: 2)
# =============================================================================
info "Adicionando produto 1 ao carrinho (qty: 2) ..."
ADD_RESPONSE=$(curl -s -X POST "$BASE_URL/api/cart/items" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{\"productId\": \"$PRODUCT_ID\", \"quantity\": 2}")

CART_ID=$(echo "$ADD_RESPONSE" | jq -r '.cart.id // empty')
if [[ -z "$CART_ID" ]]; then
  ERROR_MSG=$(echo "$ADD_RESPONSE" | jq -r '.error // "Resposta inesperada"')
  fail "Falha ao adicionar produto 1: $ERROR_MSG"
fi
ok "Produto 1 adicionado. Cart ID: $CART_ID"

# =============================================================================
# 5. Adicionar produto 2 ao carrinho (qty: 1)
# =============================================================================
info "Adicionando produto 2 ao carrinho (qty: 1) ..."
ADD_RESPONSE_2=$(curl -s -X POST "$BASE_URL/api/cart/items" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{\"productId\": \"$PRODUCT_ID_2\", \"quantity\": 1}")

ITEMS_COUNT=$(echo "$ADD_RESPONSE_2" | jq -r '.cart.items | length')
CART_TOTAL=$(echo "$ADD_RESPONSE_2" | jq -r '.cart.total')
ok "Produto 2 adicionado. Itens no carrinho: $ITEMS_COUNT"

# =============================================================================
# 6. Verificar carrinho (GET /api/cart)
# =============================================================================
info "Verificando estado do carrinho ..."
CART_RESPONSE=$(curl -s "$BASE_URL/api/cart" \
  -H "Authorization: Bearer $TOKEN")

VERIFIED_ITEMS=$(echo "$CART_RESPONSE" | jq -r '.cart.items | length')
VERIFIED_TOTAL=$(echo "$CART_RESPONSE" | jq -r '.cart.total')

if [[ "$VERIFIED_ITEMS" -lt 1 ]]; then
  fail "Carrinho vazio apos adicionar itens. Verifique a rota GET /api/cart."
fi
ok "Carrinho verificado: $VERIFIED_ITEMS item(s), total: R$ $(echo "scale=2; $VERIFIED_TOTAL/100" | bc)"

# =============================================================================
# Resultado final — proximo passo manual
# =============================================================================
echo ""
echo "================================================================="
echo -e "${GREEN}Script concluido com sucesso!${NC}"
echo "================================================================="
echo ""
echo "PROXIMO PASSO (manual — requer browser):"
echo ""
echo "  1. Abra: $BASE_URL/checkout"
echo ""
echo "  2. Complete o pagamento com o cartao de teste Stripe:"
echo "     Numero:     4242 4242 4242 4242"
echo "     Expiracao:  12/30 (qualquer data futura)"
echo "     CVC:        123"
echo ""
echo "  3. Em um terminal separado, rode o Stripe CLI para receber webhooks:"
echo "     stripe listen --forward-to $BASE_URL/api/webhooks/stripe"
echo ""
echo "  4. Apos o pagamento, verifique o status do pedido:"
echo "     curl -s $BASE_URL/api/orders -H 'Authorization: Bearer $TOKEN' | jq '.orders[0]'"
echo ""
echo "  Consulte docs/TESTING_STRIPE_LOCAL.md para guia completo e troubleshooting."
echo ""
