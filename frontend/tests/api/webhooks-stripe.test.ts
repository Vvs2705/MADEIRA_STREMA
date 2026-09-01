/**
 * tests/api/webhooks-stripe.test.ts
 *
 * Testes de integração: Webhook Stripe
 */

// Set mock secret key before importing any routes that instantiate Stripe
process.env.STRIPE_SECRET_KEY = 'sk_test_mock_key'

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest } from 'next/server'
import crypto from 'crypto'
import type Stripe from 'stripe'
import { POST } from '../../app/api/webhooks/stripe/route'
import { prisma } from '@/lib/db'

vi.mock('@/lib/db', () => ({
  prisma: {
    order: {
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}))

// Mock do stripe webhook
function createStripeSignature(
  body: string,
  secret: string
): string {
  const timestamp = Math.floor(Date.now() / 1000)
  const hmac = crypto.createHmac('sha256', secret)
  hmac.update(`${timestamp}.${body}`)
  const signature = hmac.digest('hex')
  return `t=${timestamp},v1=${signature}`
}

describe('Stripe Webhook Handler', () => {
  const STRIPE_SECRET = 'whsec_test_secret'

  // Mocks
  let prismaMock: any
  let logActionMock: any

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks()

    // Mock prisma.order
    prismaMock = prisma

    // Configure mock implementations with perfect parameter-matching isolation
    prismaMock.order.findFirst.mockImplementation(async (args: any) => {
      const stripePaymentId = args?.where?.stripePaymentId
      const id = args?.where?.id

      if (stripePaymentId === 'pi_test123' || id === 'order123') {
        return { id: 'order123', status: 'PENDING', orderNumber: 'ORD-001', userId: 'user123' }
      }
      if (stripePaymentId === 'pi_test456' || id === 'order456') {
        return { id: 'order456', status: 'PROCESSING', orderNumber: 'ORD-002', userId: 'user456' }
      }
      if (stripePaymentId === 'pi_success' || id === 'order_success') {
        return { id: 'order_success', status: 'PENDING', stripePaymentId: 'pi_success', orderNumber: 'ORD-100', userId: 'user_success' }
      }
      if (stripePaymentId === 'pi_failed' || id === 'order_failed') {
        return { id: 'order_failed', status: 'PENDING', stripePaymentId: 'pi_failed', orderNumber: 'ORD-101', userId: 'user_failed' }
      }
      if (stripePaymentId === 'pi_idempotent' || id === 'order_idem') {
        return { id: 'order_idem', status: 'PROCESSING', stripePaymentId: 'pi_idempotent' }
      }
      if (stripePaymentId === 'pi_refund' || id === 'order_refund') {
        return { id: 'order_refund', status: 'PROCESSING', stripePaymentId: 'pi_refund', orderNumber: 'ORD-200', userId: 'user_refund' }
      }
      if (stripePaymentId === 'pi_delivered' || id === 'order_delivered') {
        return { id: 'order_delivered', status: 'DELIVERED', stripePaymentId: 'pi_delivered' }
      }
      if (stripePaymentId === 'pi_error' || id === 'order_error') {
        throw new Error('Database connection failed')
      }
      return null
    })

    prismaMock.order.update.mockImplementation(async (args: any) => {
      const id = args?.where?.id
      const status = args?.data?.status
      return { id, status }
    })

    // Mock logAction
    logActionMock = vi.fn().mockResolvedValue(undefined)

    // Mock env
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', STRIPE_SECRET)
  })

  describe('Valid webhook signatures', () => {
    it('payment_intent.succeeded com signature válida → 200 OK', async () => {
      const event: Stripe.Event = {
        id: 'evt_test_succeeded',
        object: 'event',
        api_version: '2023-10-16',
        created: Math.floor(Date.now() / 1000),
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_test123',
            object: 'payment_intent',
            status: 'succeeded',
            metadata: { orderId: 'order123' },
            amount: 10000,
          } as unknown as Stripe.PaymentIntent,
        },
        request: { id: null, idempotency_key: null },
        livemode: false,
        pending_webhooks: 0,
        account: 'acct_test',
      }

      const body = JSON.stringify(event)
      const signature = createStripeSignature(body, STRIPE_SECRET)

      // Simular requisição
      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': signature },
        body,
      })

      const response = await POST(request)
      expect(response.status).toBe(200)

      // Esperado: status 200 e banco atualizado
      expect(prismaMock.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'order123' },
          data: { status: 'PROCESSING', stripePaymentId: 'pi_test123', paidAt: expect.any(Date) },
        })
      )
    })

    it('charge.refunded com signature válida → Order CANCELLED', async () => {
      const event: Stripe.Event = {
        id: 'evt_test_refund',
        object: 'event',
        api_version: '2023-10-16',
        created: Math.floor(Date.now() / 1000),
        type: 'charge.refunded',
        data: {
          object: {
            id: 'ch_test456',
            object: 'charge',
            payment_intent: 'pi_test456',
            amount: 10000,
            refunded: true,
            amount_refunded: 10000,
          } as unknown as Stripe.Charge,
        },
        request: { id: null, idempotency_key: null },
        livemode: false,
        pending_webhooks: 0,
        account: 'acct_test',
      }

      const body = JSON.stringify(event)
      const signature = createStripeSignature(body, STRIPE_SECRET)

      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': signature },
        body,
      })

      const response = await POST(request)
      expect(response.status).toBe(200)

      // Esperado: Order atualizado para CANCELLED
      expect(prismaMock.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'order456' },
          data: { status: 'CANCELLED' },
        })
      )
    })
  })

  describe('Invalid or missing signatures', () => {
    it('missing stripe-signature header → 400', async () => {
      const event: Stripe.Event = {
        id: 'evt_test_invalid',
        object: 'event',
        api_version: '2023-10-16',
        created: Math.floor(Date.now() / 1000),
        type: 'payment_intent.succeeded',
        data: { object: {} as any },
        request: { id: null, idempotency_key: null },
        livemode: false,
        pending_webhooks: 0,
        account: 'acct_test',
      }

      const body = JSON.stringify(event)

      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        body,
      })

      const response = await POST(request)
      expect(response.status).toBe(400)
    })

    it('invalid signature → 400 Unauthorized', async () => {
      const event: Stripe.Event = {
        id: 'evt_test_bad_sig',
        object: 'event',
        api_version: '2023-10-16',
        created: Math.floor(Date.now() / 1000),
        type: 'payment_intent.succeeded',
        data: { object: {} as any },
        request: { id: null, idempotency_key: null },
        livemode: false,
        pending_webhooks: 0,
        account: 'acct_test',
      }

      const body = JSON.stringify(event)
      const badSignature = 'v1=0000000000000000000000000000000000000000000000000000000000000000'

      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': badSignature },
        body,
      })

      const response = await POST(request)
      expect(response.status).toBe(401)
    })
  })

  describe('Payment intent events', () => {
    it('payment_intent.succeeded com Order PENDING → atualiza status', async () => {
      const event: Stripe.Event = {
        id: 'evt_succeeded_123',
        object: 'event',
        api_version: '2023-10-16',
        created: Math.floor(Date.now() / 1000),
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_success',
            object: 'payment_intent',
            status: 'succeeded',
            metadata: { orderId: 'order_success' },
          } as unknown as Stripe.PaymentIntent,
        },
        request: { id: null, idempotency_key: null },
        livemode: false,
        pending_webhooks: 0,
        account: 'acct_test',
      }

      const body = JSON.stringify(event)
      const signature = createStripeSignature(body, STRIPE_SECRET)

      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': signature },
        body,
      })

      const response = await POST(request)
      expect(response.status).toBe(200)

      // Validação: findFirst foi chamado com stripePaymentId correto
      expect(prismaMock.order.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { stripePaymentId: 'pi_success' },
        })
      )
    })

    it('payment_intent.payment_failed atualiza Order para CANCELLED', async () => {
      const event: Stripe.Event = {
        id: 'evt_failed_456',
        object: 'event',
        api_version: '2023-10-16',
        created: Math.floor(Date.now() / 1000),
        type: 'payment_intent.payment_failed',
        data: {
          object: {
            id: 'pi_failed',
            object: 'payment_intent',
            status: 'requires_action',
            last_payment_error: { message: 'card_declined' },
            metadata: { orderId: 'order_failed' },
          } as unknown as Stripe.PaymentIntent,
        },
        request: { id: null, idempotency_key: null },
        livemode: false,
        pending_webhooks: 0,
        account: 'acct_test',
      }

      const body = JSON.stringify(event)
      const signature = createStripeSignature(body, STRIPE_SECRET)

      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': signature },
        body,
      })

      const response = await POST(request)
      expect(response.status).toBe(200)

      // Validação: deve chamar update com status CANCELLED
      expect(prismaMock.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'order_failed' },
          data: { status: 'CANCELLED', stripePaymentId: 'pi_failed' },
        })
      )
    })

    it('payment_intent.succeeded com Order já PROCESSING → idempotente (não atualiza)', async () => {
      const event: Stripe.Event = {
        id: 'evt_idempotent',
        object: 'event',
        api_version: '2023-10-16',
        created: Math.floor(Date.now() / 1000),
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_idempotent',
            object: 'payment_intent',
            status: 'succeeded',
            metadata: { orderId: 'order_idem' },
          } as unknown as Stripe.PaymentIntent,
        },
        request: { id: null, idempotency_key: null },
        livemode: false,
        pending_webhooks: 0,
        account: 'acct_test',
      }

      const body = JSON.stringify(event)
      const signature = createStripeSignature(body, STRIPE_SECRET)

      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': signature },
        body,
      })

      const response = await POST(request)
      expect(response.status).toBe(200)

      // Validação: update NÃO deve ser chamado (idempotência)
      expect(prismaMock.order.update).not.toHaveBeenCalled()
    })
  })

  describe('Charge refund event', () => {
    it('charge.refunded com Order PROCESSING → CANCELLED', async () => {
      const event: Stripe.Event = {
        id: 'evt_refund_789',
        object: 'event',
        api_version: '2023-10-16',
        created: Math.floor(Date.now() / 1000),
        type: 'charge.refunded',
        data: {
          object: {
            id: 'ch_refund',
            object: 'charge',
            payment_intent: 'pi_refund',
            refunded: true,
            amount_refunded: 10000,
          } as unknown as Stripe.Charge,
        },
        request: { id: null, idempotency_key: null },
        livemode: false,
        pending_webhooks: 0,
        account: 'acct_test',
      }

      const body = JSON.stringify(event)
      const signature = createStripeSignature(body, STRIPE_SECRET)

      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': signature },
        body,
      })

      const response = await POST(request)
      expect(response.status).toBe(200)

      // Validação: status atualizado para CANCELLED
      expect(prismaMock.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'order_refund' },
          data: { status: 'CANCELLED' },
        })
      )
    })

    it('charge.refunded com Order DELIVERED → não cancela', async () => {
      const event: Stripe.Event = {
        id: 'evt_refund_delivered',
        object: 'event',
        api_version: '2023-10-16',
        created: Math.floor(Date.now() / 1000),
        type: 'charge.refunded',
        data: {
          object: {
            id: 'ch_delivered',
            object: 'charge',
            payment_intent: 'pi_delivered',
            refunded: true,
          } as unknown as Stripe.Charge,
        },
        request: { id: null, idempotency_key: null },
        livemode: false,
        pending_webhooks: 0,
        account: 'acct_test',
      }

      const body = JSON.stringify(event)
      const signature = createStripeSignature(body, STRIPE_SECRET)

      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': signature },
        body,
      })

      const response = await POST(request)
      expect(response.status).toBe(200)

      // Validação: NÃO cancela pedidos já entregues
      expect(prismaMock.order.update).not.toHaveBeenCalled()
    })
  })

  describe('Edge cases', () => {
    it('evento sem orderId no metadata → ignora gracefully', async () => {
      const event: Stripe.Event = {
        id: 'evt_no_metadata',
        object: 'event',
        api_version: '2023-10-16',
        created: Math.floor(Date.now() / 1000),
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_no_meta',
            object: 'payment_intent',
            status: 'succeeded',
            metadata: {}, // Sem orderId
          } as unknown as Stripe.PaymentIntent,
        },
        request: { id: null, idempotency_key: null },
        livemode: false,
        pending_webhooks: 0,
        account: 'acct_test',
      }

      const body = JSON.stringify(event)
      const signature = createStripeSignature(body, STRIPE_SECRET)

      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': signature },
        body,
      })

      const response = await POST(request)
      expect(response.status).toBe(200) // deve ignorar sem falhar

      // findFirst não deve ser chamado
      expect(prismaMock.order.findFirst).not.toHaveBeenCalled()
    })

    it('charge com payment_intent null → ignora', async () => {
      const event: Stripe.Event = {
        id: 'evt_no_pi',
        object: 'event',
        api_version: '2023-10-16',
        created: Math.floor(Date.now() / 1000),
        type: 'charge.refunded',
        data: {
          object: {
            id: 'ch_no_pi',
            object: 'charge',
            payment_intent: null, // Sem payment intent
            refunded: true,
          } as unknown as Stripe.Charge,
        },
        request: { id: null, idempotency_key: null },
        livemode: false,
        pending_webhooks: 0,
        account: 'acct_test',
      }

      const body = JSON.stringify(event)
      const signature = createStripeSignature(body, STRIPE_SECRET)

      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': signature },
        body,
      })

      const response = await POST(request)
      expect(response.status).toBe(200)

      // Não processa
      expect(prismaMock.order.findFirst).not.toHaveBeenCalled()
    })

    it('evento desconhecido → ignora mas retorna 200 OK', async () => {
      const event: Stripe.Event = {
        id: 'evt_unknown',
        object: 'event',
        api_version: '2023-10-16',
        created: Math.floor(Date.now() / 1000),
        type: 'customer.created' as any, // Tipo não mapeado
        data: { object: {} as any },
        request: { id: null, idempotency_key: null },
        livemode: false,
        pending_webhooks: 0,
        account: 'acct_test',
      }

      const body = JSON.stringify(event)
      const signature = createStripeSignature(body, STRIPE_SECRET)

      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': signature },
        body,
      })

      const response = await POST(request)
      expect(response.status).toBe(200)
    })
  })

  describe('Error handling', () => {
    it('erro ao ler body → retorna 400', async () => {
      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': 'v1=test' },
        body: 'invalid json {',
      })

      const response = await POST(request)
      expect(response.status).toBe(400)
    })

    it('erro ao processar evento → retorna 500 (Stripe retentar)', async () => {
      const event: Stripe.Event = {
        id: 'evt_error',
        object: 'event',
        api_version: '2023-10-16',
        created: Math.floor(Date.now() / 1000),
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_error',
            object: 'payment_intent',
            status: 'succeeded',
            metadata: { orderId: 'order_error' },
          } as unknown as Stripe.PaymentIntent,
        },
        request: { id: null, idempotency_key: null },
        livemode: false,
        pending_webhooks: 0,
        account: 'acct_test',
      }

      const body = JSON.stringify(event)
      const signature = createStripeSignature(body, STRIPE_SECRET)

      const request = new NextRequest('http://localhost:3000/api/webhook/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': signature },
        body,
      })

      const response = await POST(request)
      expect(response.status).toBe(500)
    })
  })
})
