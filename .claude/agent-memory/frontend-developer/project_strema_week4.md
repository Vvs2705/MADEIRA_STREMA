---
name: Strema Week 4 - Stripe Payment
description: Week 4 Stripe integration complete — files created, vitest plugin downgrade required
type: project
---

Week 4 Stripe payment form delivered: `lib/stripe-client.ts`, `components/payment-form.tsx`, `app/(customer)/orders/[id]/payment/page.tsx`, `components/__tests__/payment-form.test.tsx`.

**Why:** Phase 2 Week 4 milestone — Stripe Elements integration on top of the OAuth/order flow already in place.

**How to apply:** `PaymentForm` requires `<Elements stripe={stripePromise}>` wrapper (already in the payment page). The `getStripe()` singleton in `lib/stripe-client.ts` must be called outside of render to avoid re-creating the Stripe instance.

**Vitest note:** `@vitejs/plugin-react` was at v6 (ESM-only, requires Vite 6) but Vitest v1 bundles Vite v4/v5. Downgraded to `@vitejs/plugin-react@4` with `--legacy-peer-deps` to unblock tests. All 11 tests pass.
