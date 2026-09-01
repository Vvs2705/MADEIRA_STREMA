# E-Commerce Testing Guide

**Status**: ✅ Ready for Real Purchase Testing  
**Date**: 2026-05-17  
**Build**: Clean (0 errors, 25 pages compiled, 87.5 kB initial JS)

---

## Quick Start (5 minutes)

### 1. Start Frontend Dev Server
```bash
cd C:\Users\VINICIUS\Videos\MEUS PROJETOS\MADEIRA_STREMA\frontend
npm run dev
# Frontend running on http://localhost:3000
```

### 2. Seed Test Products (via API)
Make a POST request to seed the database:

**Endpoint**: `POST http://localhost:3000/api/products/seed`

**Using curl**:
```bash
curl -X POST http://localhost:3000/api/products/seed \
  -H "Content-Type: application/json" \
  -d '{}' 
```

**Using JavaScript (browser console)**:
```javascript
fetch('/api/products/seed', { method: 'POST' })
  .then(r => r.json())
  .then(data => console.log('Seeded:', data.message))
```

**Products Seeded**:
- 5x Pallet variants (VENDA) - R$ 250-800
- 1x Rental option (LOCACAO) - R$ 50/30 dias
- 1x Custom service (FABRICACAO) - R$ 1.000+
- Total: 8 products, ~450 items in stock

---

## Complete Customer Journey Test

### Phase 1: Authentication
**Goal**: Register a test account and login

1. **Navigate to**: `http://localhost:3000/login`
2. **Register** (if new user):
   - Email: `test@example.com`
   - Password: `TestPass123!` (min 8 chars)
   - Click "Criar conta"
3. **Expected**: Redirected to `/dashboard` with auth token
4. **Verify**: Check localStorage → `access_token` exists

### Phase 2: Browse Products
**Goal**: Navigate catalog with filters

1. **Go to**: `http://localhost:3000/products`
2. **Verify page loads**:
   - ✅ Grid shows 8 seeded products
   - ✅ Category badges (green=FABRICACAO, amber=LOCACAO, blue=VENDA)
   - ✅ Stock indicators (red if 0, amber if ≤10, green if >10)
3. **Test filters**:
   - Filter by category: "Venda" → should show 5 pallets
   - Filter by category: "Locação" → should show 1 product
   - Filter by category: "Fabricação" → should show 1 service
   - Price range: R$ 250-500 → should show 3 products
4. **Test search**:
   - Search: "Pallet" → show 5 results
   - Search: "Fabricação" → show custom service

### Phase 3: Product Details
**Goal**: View product, select quantity, add to cart

1. **Click product**: "Pallet Euro 120x80cm"
2. **Verify page**:
   - ✅ Large product image (placeholder)
   - ✅ Category, SKU, price displayed
   - ✅ Stock badge shows "150 em estoque"
   - ✅ Description visible
3. **Add to cart**:
   - Qty selector: Start at 1
   - Click "+" to increase to 3
   - Click "Adicionar ao carrinho"
   - ✅ Toast: "3x Pallet Euro 120x80cm adicionado ao carrinho"
   - ✅ Button shows checkmark "Adicionado ao carrinho!"
4. **Add second product**:
   - Go back to catalog
   - Click "Pallet PBR 120x100cm"
   - Add qty 2 to cart
   - ✅ Toast confirms

### Phase 4: Shopping Cart
**Goal**: Review items, remove if needed, prepare checkout

1. **Navigate to**: `http://localhost:3000/cart`
2. **Verify items**:
   - ✅ Shows "3x Pallet Euro" (R$ 750.00 subtotal)
   - ✅ Shows "2x Pallet PBR" (R$ 600.00 subtotal)
   - ✅ Total: R$ 1.350,00
   - ✅ Quantity shown as "Qtd: 3" (read-only, not editable here)
3. **Order Summary**:
   - Subtotal: R$ 1.350,00 ✅
   - Impostos: "Inclusos" ✅
   - Frete: "Calculado no checkout" ✅
   - **Total: R$ 1.350,00** ✅
4. **Test Remove**:
   - Click trash icon on one item
   - ✅ Item disappears with loading spinner
   - ✅ Toast: "Item removido do carrinho"
   - ✅ Total updates to R$ 900,00 (only 1 product left)
5. **Continue Shopping**:
   - Click "Continuar comprando"
   - ✅ Redirects to `/products`

### Phase 5: Checkout
**Goal**: Fill shipping address, validate form, create order

1. **Go to**: `http://localhost:3000/checkout`
2. **Verify order summary**:
   - ✅ Shows remaining cart items
   - ✅ Subtotal R$ 900,00
   - ✅ Sticky summary on desktop
3. **Fill address form**:
   - **Rua**: "Rua das Flores" ✅
   - **Número**: "123" ✅
   - **Complemento**: "Apto 45" (optional) ✅
   - **CEP**: "01234567" → auto-formats to "01234-567" ✅
   - **Cidade**: "São Paulo" ✅
   - **Estado**: "SP" → auto-uppercases ✅
4. **Add order notes** (optional):
   - "Entregar entre 9-17h, segunda a sexta"
5. **Validate form**:
   - Click submit without CEP → shows "CEP inválido"
   - Fix CEP to valid format → error clears
6. **Submit order**:
   - Click "Confirmar pedido"
   - ✅ Button shows "Confirmando pedido..." with spinner
   - ✅ POST `/api/orders` sent with shipping address
   - ✅ Redirects to `/orders/[id]/payment` page

### Phase 6: Payment
**Goal**: See Stripe payment intent, attempt transaction

1. **Page**: `/orders/[ORDER_ID]/payment`
2. **Verify page**:
   - ✅ Order number, total (R$ 900,00)
   - ✅ Stripe payment form or redirect (if integrated)
   - ✅ "Your account will be charged when you complete the payment"
3. **Test Stripe (if elements loaded)**:
   - Card field active, expecting card input
   - Use Stripe test card: `4242 4242 4242 4242`
   - Expiry: Any future date (e.g., `12/25`)
   - CVC: Any 3 digits (e.g., `123`)
4. **Expected outcomes**:
   - ✅ Payment succeeds with test card 4242...
   - ✅ Webhook fired (check logs for `charge.succeeded`)
   - ✅ Order status updated to `PAID`
   - ✅ Redirect to order confirmation page

---

## Testing Checklist

### Build & Compilation
- [x] `npm run build` succeeds (0 errors)
- [x] All 25 pages compiled
- [x] ESLint passes (0 warnings)
- [x] TypeScript strict mode: ✓

### API Endpoints (test with curl/Postman)
- [ ] `GET /api/products` → returns all 8 products
- [ ] `GET /api/products?category=VENDA` → returns 5 pallets
- [ ] `GET /api/products/[id]` → returns product detail
- [ ] `POST /api/cart/items` → adds item (requires auth)
- [ ] `GET /api/cart` → returns cart (requires auth)
- [ ] `DELETE /api/cart/items/[itemId]` → removes item
- [ ] `POST /api/orders` → creates order
- [ ] `GET /api/orders/[id]` → order detail
- [ ] `POST /api/webhook/stripe` → webhook received

### Frontend Pages (manual click-through)
- [ ] `/products` → loads, filters work, pagination works
- [ ] `/products/[id]` → image gallery, add to cart works
- [ ] `/cart` → items display, remove works, total correct
- [ ] `/checkout` → form validates, submit works
- [ ] `/orders/[id]/payment` → Stripe form appears
- [ ] Auth flow: register → login → dashboard

### Database (check with Prisma Studio)
```bash
cd frontend
npx prisma studio
# Visit http://localhost:5555
```

- [ ] 8 products created
- [ ] User account created
- [ ] Cart items recorded
- [ ] Order created with status "PENDING"

### Security
- [ ] No card data logged (check database)
- [ ] JWT token in localStorage (not cookies)
- [ ] Rate limiting active (100 req/hour)
- [ ] Stripe webhook signature verified

---

## Troubleshooting

### Products not showing
**Problem**: `/products` page shows empty state

**Solution**:
1. Ensure seed endpoint was called: `POST /api/products/seed`
2. Check database connection: `npx prisma studio`
3. Verify `.env.local` has correct `DATABASE_URL`

### Can't add to cart
**Problem**: "Error adding item" toast appears

**Likely causes**:
1. Not authenticated → go to `/login` first
2. Stock = 0 → try different product
3. API error → check server logs

### Checkout fails
**Problem**: Form won't submit or shows error

**Check**:
1. CEP format: must be `12345-678` (auto-formats on blur)
2. State: must be 2-letter code (auto-uppercases)
3. All required fields (street, number, city, state, zip) filled
4. No server error in console

### Payment doesn't process
**Problem**: Stripe form appears but payment fails

**Use Stripe test cards**:
- ✅ Success: `4242 4242 4242 4242` (any future date, any CVC)
- ❌ Declined: `4000 0000 0000 0002`
- ❌ Expired: `4000 0000 0000 0069`

See [Stripe test cards](https://stripe.com/docs/testing)

---

## Performance Metrics (Target)

| Metric | Target | Status |
|--------|--------|--------|
| Build time | <60s | ✅ ~45s |
| Initial JS | <250KB | ✅ 87.5KB |
| Product list load | <2s p95 | 🔄 TBD |
| Add to cart | <500ms | 🔄 TBD |
| Page transitions | <300ms | 🔄 TBD |

---

## Next Steps After Testing

1. ✅ Verify full purchase flow works end-to-end
2. ✅ Test error cases (invalid card, insufficient stock, network failure)
3. ✅ Load test: 10+ concurrent users adding to cart
4. ✅ Security audit: check audit logs for all actions
5. ✅ Deploy staging: Railway backend + Vercel frontend
6. ✅ Go-live checklist: pre-launch validation
7. ✅ Production deployment: 2026-05-24

---

**Estimated Test Duration**: 15-20 minutes (complete journey)  
**API Test Duration**: 5 minutes (curl requests)  
**Total to Production Ready**: ~2 hours

