/**
 * POST /api/webhook/stripe
 *
 * Recebe eventos do Stripe e atualiza status de pedidos.
 * OBRIGATÓRIO: verificar assinatura antes de processar.
 * Idempotente: processar o mesmo evento duas vezes não causa efeitos duplicados.
 *
 * Nota: Em Next.js 14+ App Router, raw body é acessível via request.arrayBuffer()
 */

import { NextRequest, NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { prisma } from '@/lib/db'
import { constructWebhookEvent } from '@/lib/stripe'
import { env } from '@/lib/env'
import { logAction } from '@/lib/logger'

// ---------------------------------------------------------------------------
// Handlers por tipo de evento
// ---------------------------------------------------------------------------

async function handlePaymentIntentSucceeded(intent: Stripe.PaymentIntent) {
  const orderId = intent.metadata?.orderId
  if (!orderId) {
    console.warn('[Webhook] payment_intent.succeeded sem orderId no metadata')
    return
  }

  // Buscar pedido pelo stripePaymentId
  const order = await prisma.order.findFirst({
    where: { stripePaymentId: intent.id },
    select: { id: true, status: true, orderNumber: true, userId: true },
  })

  if (!order) {
    console.warn('[Webhook] Pedido não encontrado para intent:', intent.id)
    return
  }

  // Idempotência: só atualizar se ainda em PENDING
  if (order.status !== 'PENDING') {
    return
  }

  await prisma.order.update({
    where: { id: order.id },
    data: { status: 'PROCESSING' },
  })

  await logAction({
    userId: order.userId,
    action: 'PAYMENT_SUCCESS',
    resourceType: 'Order',
    resourceId: order.id,
    details: {
      orderNumber: order.orderNumber,
      stripeIntentId: intent.id,
      // amount: nunca logar valor completo do cartão ou PII
    },
  })
}

async function handlePaymentIntentFailed(intent: Stripe.PaymentIntent) {
  const order = await prisma.order.findFirst({
    where: { stripePaymentId: intent.id },
    select: { id: true, status: true, orderNumber: true, userId: true },
  })

  if (!order) return

  // Manter PENDING para permitir nova tentativa
  if (order.status !== 'PENDING') return

  await logAction({
    userId: order.userId,
    action: 'PAYMENT_FAILED',
    resourceType: 'Order',
    resourceId: order.id,
    details: {
      orderNumber: order.orderNumber,
      failureCode: intent.last_payment_error?.code ?? 'unknown',
    },
  })
}

async function handleChargeRefunded(charge: Stripe.Charge) {
  const paymentIntentId =
    typeof charge.payment_intent === 'string'
      ? charge.payment_intent
      : charge.payment_intent?.id

  if (!paymentIntentId) return

  const order = await prisma.order.findFirst({
    where: { stripePaymentId: paymentIntentId },
    select: { id: true, status: true, orderNumber: true, userId: true },
  })

  if (!order) return

  // Só cancelar se não entregue
  if (order.status === 'DELIVERED') return

  await prisma.order.update({
    where: { id: order.id },
    data: { status: 'CANCELLED' },
  })

  await logAction({
    userId: order.userId,
    action: 'ORDER_CANCEL',
    resourceType: 'Order',
    resourceId: order.id,
    details: {
      orderNumber: order.orderNumber,
      reason: 'refund_via_stripe',
    },
  })
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  const signature = request.headers.get('stripe-signature')

  if (!signature) {
    return NextResponse.json({ error: 'Assinatura ausente' }, { status: 400 })
  }

  let rawBody: string
  try {
    rawBody = await request.text()
  } catch {
    return NextResponse.json({ error: 'Erro ao ler body' }, { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = constructWebhookEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Assinatura inválida'
    // Nunca logar o corpo ou assinatura
    console.error('[Webhook] Verificação de assinatura falhou:', message)
    return NextResponse.json({ error: 'Assinatura inválida' }, { status: 400 })
  }

  // Processar evento de forma idempotente
  try {
    switch (event.type) {
      case 'payment_intent.succeeded':
        await handlePaymentIntentSucceeded(event.data.object as Stripe.PaymentIntent)
        break

      case 'payment_intent.payment_failed':
        await handlePaymentIntentFailed(event.data.object as Stripe.PaymentIntent)
        break

      case 'charge.refunded':
        await handleChargeRefunded(event.data.object as Stripe.Charge)
        break

      default:
        // Ignorar eventos não mapeados — Stripe espera 200 mesmo assim
        break
    }
  } catch (err) {
    // Log do erro sem dados sensíveis, mas retornar 500 para Stripe retentar
    console.error('[Webhook] Erro ao processar evento:', event.type, err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Erro ao processar evento' }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}
