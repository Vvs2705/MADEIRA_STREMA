'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Elements } from '@stripe/react-stripe-js'
import { getStripe } from '@/lib/stripe-client'
import { PaymentForm } from '@/components/payment-form'
import { useOrderDetail } from '@/hooks/use-orders'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'

const stripePromise = getStripe()

function PageSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  )
}

export default function PaymentPage() {
  const params = useParams()
  const orderId = typeof params.id === 'string' ? params.id : ''

  const { order, isLoading, error } = useOrderDetail(orderId)

  if (isLoading) {
    return (
      <div className="mx-auto max-w-md px-4 py-8">
        <PageSkeleton />
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-md px-4 py-8">
        <Link
          href="/orders"
          className="mb-6 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para pedidos
        </Link>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-destructive" role="alert">
              {error ?? 'Pedido não encontrado.'}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-md px-4 py-8 space-y-6">
      <div>
        <Link
          href={`/orders/${orderId}`}
          className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para o pedido
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Pagamento</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Total:{' '}
          <span className="font-semibold text-foreground">
            {order.total.toLocaleString('pt-BR', {
              style: 'currency',
              currency: 'BRL',
            })}
          </span>
        </p>
      </div>

      <Elements stripe={stripePromise}>
        <PaymentForm orderId={orderId} total={order.total} />
      </Elements>
    </div>
  )
}
