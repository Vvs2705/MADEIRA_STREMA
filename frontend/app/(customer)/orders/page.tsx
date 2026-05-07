'use client'

import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ShoppingBag } from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { OrderStatusBadge } from '@/components/order-status-badge'
import { useOrders } from '@/hooks/use-orders'
import { type OrderSummary } from '@/lib/validators'

// Metadata não funciona em 'use client' — exportamos da página pai ou via generateMetadata
// Deixado como referência para quando migrar para Server Component
// export const metadata: Metadata = { title: 'Meus Pedidos' }

function formatCurrency(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

function formatDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

// --- Sub-components ---

function OrderSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => (
        <Card key={i}>
          <CardContent className="p-6">
            <div className="flex justify-between">
              <div className="space-y-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-24" />
              </div>
              <Skeleton className="h-6 w-20" />
            </div>
            <div className="mt-4 border-t pt-4 flex justify-between">
              <Skeleton className="h-6 w-28" />
              <Skeleton className="h-4 w-24" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-16 text-center">
        <ShoppingBag
          className="h-12 w-12 text-muted-foreground"
          aria-hidden="true"
        />
        <div>
          <p className="font-medium">Nenhum pedido ainda</p>
          <p className="text-sm text-muted-foreground mt-1">
            Comece criando uma cotação para seu estoque de paletes.
          </p>
        </div>
        <Link
          href="/quotation"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Criar cotação
        </Link>
      </CardContent>
    </Card>
  )
}

interface OrderCardProps {
  order: OrderSummary
}

function OrderCard({ order }: OrderCardProps) {
  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-semibold">
              Pedido{' '}
              <span className="font-mono text-muted-foreground">
                #{order.id.slice(0, 8)}
              </span>
            </p>
            <p className="text-sm text-muted-foreground mt-0.5">
              {formatDate(order.data_pedido)}
            </p>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        <div className="mt-4 flex items-center justify-between border-t pt-4">
          <p className="text-lg font-bold text-green-700">
            {formatCurrency(order.total)}
          </p>
          <Link
            href={`/orders/${order.id}`}
            className="flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
            aria-label={`Ver detalhes do pedido ${order.id.slice(0, 8)}`}
          >
            Ver detalhes
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}

// --- Page ---

export default function OrdersPage() {
  const { orders, isLoading, error } = useOrders()

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Meus Pedidos</h1>
        <p className="text-muted-foreground mt-1">
          Acompanhe o status das suas compras
        </p>
      </div>

      {isLoading && <OrderSkeleton />}

      {!isLoading && error && (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          </CardContent>
        </Card>
      )}

      {!isLoading && !error && orders.length === 0 && <EmptyState />}

      {!isLoading && !error && orders.length > 0 && (
        <ul className="space-y-4" aria-label="Lista de pedidos">
          {orders.map((order) => (
            <li key={order.id}>
              <OrderCard order={order} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
