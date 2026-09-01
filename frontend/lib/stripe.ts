/**
 * Stripe Server SDK — Strema
 *
 * Todas as chamadas ao Stripe acontecem EXCLUSIVAMENTE no servidor.
 * Nunca importar este módulo em componentes client ('use client').
 *
 * NUNCA armazenar dados de cartão — o Stripe tokeniza tudo.
 */

import Stripe from 'stripe'
import { env } from '@/lib/env'

// ---------------------------------------------------------------------------
// Singleton Stripe — uma instância por processo
// ---------------------------------------------------------------------------

let _stripe: Stripe | null = null

/**
 * Retorna instância singleton do Stripe SDK.
 * Configurada com API version fixa para evitar breaking changes silenciosos.
 */
export function getStripeServer(): Stripe {
  if (!_stripe) {
    _stripe = new Stripe(env.STRIPE_SECRET_KEY, {
      apiVersion: '2026-04-22.dahlia',
      typescript: true,
      maxNetworkRetries: 2,
      timeout: 10_000, // 10s timeout
    })
  }
  return _stripe
}

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export interface CreatePaymentIntentParams {
  amountCents: number
  currency?: string
  orderId: string
  userId: string
  customerEmail?: string
}

export interface PaymentIntentResult {
  clientSecret: string
  paymentIntentId: string
  status: Stripe.PaymentIntent.Status
}

export interface CreateCustomerParams {
  userId: string
  email: string
  name?: string
  company?: string
}

export interface RefundParams {
  paymentIntentId: string
  amountCents?: number
  reason?: Stripe.RefundCreateParams.Reason
}

// ---------------------------------------------------------------------------
// createPaymentIntent
// ---------------------------------------------------------------------------

/**
 * Cria um PaymentIntent para um pedido.
 * O clientSecret retornado vai para o frontend para confirmação.
 */
export async function createPaymentIntent(
  params: CreatePaymentIntentParams,
): Promise<PaymentIntentResult> {
  const stripe = getStripeServer()
  const { amountCents, orderId, userId, customerEmail, currency = 'brl' } = params

  if (amountCents <= 0) {
    throw new Error('Valor do pagamento deve ser maior que zero')
  }

  const intent = await stripe.paymentIntents.create({
    amount: amountCents,
    currency,
    metadata: {
      orderId,
      userId,
    },
    receipt_email: customerEmail ?? undefined,
    // PIX e cartão (BRL)
    payment_method_types: ['card'],
    // Idempotência: mesmo orderId não cria duplicate
    // (controlado externamente via idempotency key)
  })

  if (!intent.client_secret) {
    throw new Error('Stripe não retornou client_secret')
  }

  return {
    clientSecret: intent.client_secret,
    paymentIntentId: intent.id,
    status: intent.status,
  }
}

// ---------------------------------------------------------------------------
// retrievePaymentIntent
// ---------------------------------------------------------------------------

/**
 * Recupera o estado atual de um PaymentIntent.
 * Útil para verificar status após webhook ou redirect.
 */
export async function retrievePaymentIntent(
  paymentIntentId: string,
): Promise<Stripe.PaymentIntent> {
  const stripe = getStripeServer()
  return stripe.paymentIntents.retrieve(paymentIntentId)
}

// ---------------------------------------------------------------------------
// createCustomer
// ---------------------------------------------------------------------------

/**
 * Cria um Customer no Stripe vinculado ao userId.
 * Armazena apenas o customerId — nunca dados sensíveis.
 */
export async function createStripeCustomer(
  params: CreateCustomerParams,
): Promise<string> {
  const stripe = getStripeServer()
  const { userId, email, name, company } = params

  const customer = await stripe.customers.create({
    email,
    name: name ?? undefined,
    description: company ?? undefined,
    metadata: { userId },
  })

  return customer.id
}

// ---------------------------------------------------------------------------
// attachPaymentMethod
// ---------------------------------------------------------------------------

/**
 * Vincula um PaymentMethod a um Customer existente.
 */
export async function attachPaymentMethod(
  customerId: string,
  paymentMethodId: string,
): Promise<void> {
  const stripe = getStripeServer()

  await stripe.paymentMethods.attach(paymentMethodId, {
    customer: customerId,
  })
}

// ---------------------------------------------------------------------------
// refund
// ---------------------------------------------------------------------------

/**
 * Inicia um reembolso total ou parcial de um PaymentIntent.
 * Reembolso parcial: informar amountCents (em centavos).
 */
export async function refundPayment(
  params: RefundParams,
): Promise<Stripe.Refund> {
  const stripe = getStripeServer()
  const { paymentIntentId, amountCents, reason = 'requested_by_customer' } = params

  return stripe.refunds.create({
    payment_intent: paymentIntentId,
    ...(amountCents ? { amount: amountCents } : {}),
    reason,
  })
}

// ---------------------------------------------------------------------------
// constructWebhookEvent — verificação de assinatura obrigatória
// ---------------------------------------------------------------------------

/**
 * Constrói e valida um evento Stripe a partir do payload bruto.
 * OBRIGATÓRIO: sempre verificar a assinatura antes de processar.
 * Lança StripeSignatureVerificationError se a assinatura for inválida.
 */
export function constructWebhookEvent(
  rawBody: string | Buffer,
  signature: string,
  webhookSecret: string,
): Stripe.Event {
  const stripe = getStripeServer()
  return stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)
}
