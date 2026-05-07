'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  useStripe,
  useElements,
  CardElement,
} from '@stripe/react-stripe-js'
import { post } from '@/lib/api-client'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'

interface PaymentIntentResponse {
  client_secret: string
}

interface ConfirmPaymentPayload {
  payment_id: string
}

interface PaymentFormProps {
  orderId: string
  total: number
}

const CARD_ELEMENT_OPTIONS = {
  style: {
    base: {
      fontSize: '16px',
      color: '#09090b',
      fontFamily: 'inherit',
      '::placeholder': {
        color: '#71717a',
      },
    },
    invalid: {
      color: '#ef4444',
    },
  },
}

export function PaymentForm({ orderId, total }: PaymentFormProps) {
  const router = useRouter()
  const stripe = useStripe()
  const elements = useElements()

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const formattedTotal = total.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (!stripe || !elements) return

    const cardElement = elements.getElement(CardElement)
    if (!cardElement) return

    setIsLoading(true)
    setError(null)

    try {
      // 1. Obter Payment Intent do backend
      const { client_secret } = await post<PaymentIntentResponse>(
        `/api/orders/${orderId}/payment-intent`
      )

      // 2. Confirmar pagamento via Stripe
      const { error: stripeError, paymentIntent } =
        await stripe.confirmCardPayment(client_secret, {
          payment_method: {
            card: cardElement,
          },
        })

      if (stripeError) {
        setError(stripeError.message ?? 'Erro ao processar pagamento.')
        return
      }

      if (paymentIntent?.status !== 'succeeded') {
        setError('Pagamento não confirmado. Tente novamente.')
        return
      }

      // 3. Notificar backend para atualizar status do pedido
      await post<void, ConfirmPaymentPayload>(
        `/api/orders/${orderId}/confirm-payment`,
        { payment_id: paymentIntent.id }
      )

      router.push(`/orders/${orderId}?payment=success`)
    } catch {
      setError('Falha na comunicação com o servidor. Tente novamente.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Dados do cartão</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {/* Stripe CardElement */}
          <div
            className="rounded-md border border-input bg-background px-3 py-3 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2"
            aria-label="Dados do cartão de crédito"
          >
            <CardElement options={CARD_ELEMENT_OPTIONS} />
          </div>

          {/* Erro */}
          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Submit */}
          <Button
            type="submit"
            className="w-full"
            disabled={!stripe || !elements || isLoading}
            aria-busy={isLoading}
          >
            {isLoading ? 'Processando...' : `Pagar ${formattedTotal}`}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
