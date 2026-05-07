'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { OrderStatusBadge } from '@/components/order-status-badge'
import { OrderTimeline } from '@/components/order-timeline'
import { useOrderDetail } from '@/hooks/use-orders'
import { useNotifications, notify } from '@/components/notifications'

function formatCurrency(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

// --- Skeletons ---

function PageSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-48" />
      {[1, 2, 3].map((i) => (
        <Card key={i}>
          <CardContent className="p-6 space-y-3">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

// --- Page ---

export default function OrderDetailPage() {
  const params = useParams()
  const id = typeof params.id === 'string' ? params.id : ''

  const { order, isLoading, error } = useOrderDetail(id)
  const { toast } = useNotifications()

  // Notifica quando rastreamento fica disponível (primeira vez que aparece)
  const notifiedTrackingRef = useRef<string | null>(null)
  useEffect(() => {
    const tracking = order?.freight?.rastreamento
    if (tracking && tracking !== notifiedTrackingRef.current) {
      notifiedTrackingRef.current = tracking
      toast(notify.deliveryUpdated(tracking))
    }
  }, [order?.freight?.rastreamento, toast])

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <PageSkeleton />
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <Link
          href="/orders"
          className="mb-6 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para pedidos
        </Link>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-destructive text-sm" role="alert">
              {error ?? 'Pedido não encontrado.'}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const shortId = order.id.slice(0, 8)

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 space-y-6">
      {/* Cabeçalho */}
      <div>
        <Link
          href="/orders"
          className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para pedidos
        </Link>
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">
            Pedido{' '}
            <span className="font-mono text-muted-foreground">#{shortId}</span>
          </h1>
          <OrderStatusBadge status={order.status} />
        </div>
      </div>

      {/* Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Progresso</CardTitle>
        </CardHeader>
        <CardContent>
          <OrderTimeline currentStatus={order.status} />
        </CardContent>
      </Card>

      {/* Detalhes do pedido */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Detalhes</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-3">
            <div className="flex justify-between text-sm">
              <dt className="text-muted-foreground">Produto</dt>
              <dd className="font-medium">{order.quotation.product_id}</dd>
            </div>
            <div className="flex justify-between text-sm">
              <dt className="text-muted-foreground">Quantidade</dt>
              <dd className="font-medium">
                {order.quotation.quantity.toLocaleString('pt-BR')} un.
              </dd>
            </div>
            <div className="flex justify-between text-sm">
              <dt className="text-muted-foreground">CEP de entrega</dt>
              <dd className="font-medium font-mono">{order.quotation.cep}</dd>
            </div>
            <div className="flex justify-between border-t pt-3">
              <dt className="font-semibold">Total</dt>
              <dd className="font-bold text-green-700">
                {formatCurrency(order.total)}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Pagamento */}
      {order.payment && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pagamento</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3">
              <div className="flex justify-between text-sm">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <Badge variant="secondary">{order.payment.status}</Badge>
                </dd>
              </div>
              <div className="flex justify-between text-sm">
                <dt className="text-muted-foreground">Método</dt>
                <dd className="font-medium">{order.payment.metodo}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      )}

      {/* Entrega */}
      {order.freight && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Entrega</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3">
              <div className="flex justify-between text-sm">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <Badge variant="secondary">{order.freight.status}</Badge>
                </dd>
              </div>
              {order.freight.rastreamento && (
                <div className="flex justify-between items-center text-sm">
                  <dt className="text-muted-foreground">Rastreamento</dt>
                  <dd>
                    <a
                      href={`https://tracking.melhorenvio.com.br/${order.freight.rastreamento}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 font-mono text-primary underline-offset-4 hover:underline"
                      aria-label={`Rastrear envio ${order.freight.rastreamento}`}
                    >
                      {order.freight.rastreamento}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
