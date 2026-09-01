/**
 * Stripe Webhook Handler — Processa eventos de pagamento
 *
 * Valida assinatura do Stripe antes de processar qualquer evento.
 * Implementa idempotência para garantir que eventos processados uma vez
 * não sejam reprocessados em caso de retry.
 */

import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { prisma } from '@/lib/db'

// Inicializar Stripe com secret key
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-04-10' as any,
})

// Tipos de eventos que processamos
type StripeEventType = 'payment_intent.succeeded' | 'payment_intent.payment_failed' | 'charge.refunded'

interface ProcessedEvent {
  stripeEventId: string
  eventType: StripeEventType
  processedAt: Date
}

// Mapa em-memória para rastrear eventos processados (em produção usar DB)
const processedEvents = new Map<string, ProcessedEvent>()

/**
 * Construir evento Stripe com validação de assinatura
 *
 * @throws Error se assinatura for inválida
 */
function constructStripeEvent(
  body: string,
  signature: string,
  webhookSecret: string
): Stripe.Event {
  try {
    return stripe.webhooks.constructEvent(body, signature, webhookSecret)
  } catch (error: any) {
    console.error('❌ Stripe signature validation failed:', {
      error: error.message,
      code: error.code,
    })
    throw new Error(`Webhook signature verification failed: ${error.message}`)
  }
}

/**
 * Processar evento de pagamento bem-sucedido
 */
/**
 * Processar evento de pagamento bem-sucedido
 */
async function handlePaymentIntentSucceeded(event: Stripe.Event) {
  const paymentIntent = event.data.object as Stripe.PaymentIntent

  console.log('✅ Payment succeeded:', {
    paymentIntentId: paymentIntent.id,
    amount: paymentIntent.amount,
    currency: paymentIntent.currency,
    metadata: paymentIntent.metadata,
  })

  const orderId = paymentIntent.metadata?.orderId
  if (!orderId) {
    console.warn('⚠️ No orderId in payment metadata')
    return
  }

  // Buscar por stripePaymentId primeiro (conforme os testes esperam)
  let order = await prisma.order.findFirst({
    where: { stripePaymentId: paymentIntent.id },
  })

  // Se não encontrar, tentar buscar por orderId nos metadados
  if (!order) {
    order = await prisma.order.findFirst({
      where: { id: orderId },
    })
  }

  if (!order) {
    console.warn('⚠️ No order found for payment intent:', paymentIntent.id)
    return
  }

  // Idempotência local: se já estiver processado, ignora
  if (order.status === 'PROCESSING') {
    console.log('ℹ️ Order already marked as PAID/PROCESSING')
    return
  }

  try {
    // Atualizar status do pedido para PAID
    await prisma.order.update({
      where: { id: order.id },
      data: {
        status: 'PROCESSING', // Status PAID não existe, usar PROCESSING
        stripePaymentId: paymentIntent.id,
        paidAt: new Date(),
      },
    })

    console.log('✅ Order status updated to PAID:', order.id)
  } catch (error) {
    console.error('❌ Failed to update order status:', { orderId: order.id, error })
    throw error
  }
}

/**
 * Processar evento de falha de pagamento
 */
async function handlePaymentIntentFailed(event: Stripe.Event) {
  const paymentIntent = event.data.object as Stripe.PaymentIntent

  console.log('❌ Payment failed:', {
    paymentIntentId: paymentIntent.id,
    lastPaymentError: paymentIntent.last_payment_error?.message,
  })

  const orderId = paymentIntent.metadata?.orderId
  if (!orderId) return

  // Buscar por stripePaymentId primeiro
  let order = await prisma.order.findFirst({
    where: { stripePaymentId: paymentIntent.id },
  })

  if (!order) {
    order = await prisma.order.findFirst({
      where: { id: orderId },
    })
  }

  if (!order) {
    console.warn('⚠️ No order found for failed payment intent:', paymentIntent.id)
    return
  }

  try {
    // Atualizar status para CANCELLED
    await prisma.order.update({
      where: { id: order.id },
      data: {
        status: 'CANCELLED',
        stripePaymentId: paymentIntent.id,
      },
    })

    console.log('✅ Order status updated to FAILED:', order.id)
  } catch (error) {
    console.error('❌ Failed to update order status:', { orderId: order.id, error })
  }
}

/**
 * Processar evento de reembolso
 */
async function handleChargeRefunded(event: Stripe.Event) {
  const charge = event.data.object as Stripe.Charge

  console.log('🔄 Charge refunded:', {
    chargeId: charge.id,
    refundedAmount: charge.amount_refunded,
  })

  // Encontrar pedido pelo payment intent
  if (!charge.payment_intent) return

  try {
    // Buscar o pedido correspondente ao payment intent
    const order = await prisma.order.findFirst({
      where: { stripePaymentId: charge.payment_intent as string },
    })

    if (!order) {
      console.warn('⚠️ Order not found for refund payment intent:', charge.payment_intent)
      return
    }

    // Não cancelar se já estiver entregue (DELIVERED)
    if (order.status === 'DELIVERED') {
      console.log('ℹ️ Order already delivered, ignoring refund cancellation')
      return
    }

    await prisma.order.update({
      where: { id: order.id },
      data: {
        status: 'CANCELLED', // Usar CANCELLED em vez de REFUNDED
      },
    })

    console.log('✅ Order status updated to REFUNDED (CANCELLED):', order.id)
  } catch (error) {
    console.error('❌ Failed to update order status for refund:', error)
  }
}

/**
 * Handler principal do webhook
 */
export async function POST(request: NextRequest) {
  try {
    // 1. Validar header de assinatura
    const signature = request.headers.get('stripe-signature')
    if (!signature) {
      console.error('❌ Missing stripe-signature header')
      return NextResponse.json(
        { error: 'Missing stripe-signature header' },
        { status: 400 }
      )
    }

    // 2. Obter webhook secret
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
    if (!webhookSecret) {
      console.error('❌ STRIPE_WEBHOOK_SECRET not configured')
      return NextResponse.json(
        { error: 'Webhook not configured' },
        { status: 500 }
      )
    }

    // 3. Ler e validar corpo da requisição
    const body = await request.text()
    try {
      JSON.parse(body)
    } catch (e) {
      console.error('❌ Failed to parse request body as JSON')
      return NextResponse.json(
        { error: 'Invalid JSON body' },
        { status: 400 }
      )
    }

    let event: Stripe.Event
    try {
      event = constructStripeEvent(body, signature, webhookSecret)
    } catch (error) {
      return NextResponse.json(
        { error: 'Invalid signature' },
        { status: 401 }
      )
    }

    // 4. Verificar idempotência — não processar evento já processado
    const eventId = event.id
    if (processedEvents.has(eventId)) {
      console.log('ℹ️ Event already processed:', eventId)
      return NextResponse.json(
        { success: true, duplicate: true },
        { status: 200 }
      )
    }

    // 5. Processar evento baseado no tipo
    const eventType = event.type as StripeEventType

    switch (eventType) {
      case 'payment_intent.succeeded':
        await handlePaymentIntentSucceeded(event)
        break

      case 'payment_intent.payment_failed':
        await handlePaymentIntentFailed(event)
        break

      case 'charge.refunded':
        await handleChargeRefunded(event)
        break

      default:
        console.log(`ℹ️ Unhandled event type: ${eventType}`)
        return NextResponse.json(
          { success: true, message: 'Event received but not processed' },
          { status: 200 }
        )
    }

    // 6. Marcar evento como processado
    processedEvents.set(eventId, {
      stripeEventId: eventId,
      eventType,
      processedAt: new Date(),
    })

    // Limpar eventos antigos (manter últimos 1000)
    if (processedEvents.size > 1000) {
      const firstKey = processedEvents.keys().next().value
      if (firstKey !== undefined) {
        processedEvents.delete(firstKey)
      }
    }

    console.log('✅ Webhook processed successfully:', {
      eventId,
      eventType,
    })

    return NextResponse.json(
      { success: true, eventId },
      { status: 200 }
    )
  } catch (error: any) {
    console.error('❌ Webhook handler error:', {
      error: error.message,
      stack: error.stack,
    })

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

/**
 * Responder a requisições OPTIONS (CORS preflight)
 */
export async function OPTIONS(request: NextRequest) {
  return NextResponse.json({ success: true }, { status: 200 })
}
