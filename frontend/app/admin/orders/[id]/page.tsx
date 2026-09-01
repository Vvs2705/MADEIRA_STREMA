'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import {
  ArrowLeft,
  CheckCircle,
  Clock,
  Package,
  PackageCheck,
  Truck,
  XCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/admin/status-badge'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import {
  useAdminOrderDetail,
  useUpdateOrderStatus,
} from '@/hooks/use-admin-orders'
import type { AdminOrderStatus } from '@/lib/admin-validators'

// --- Helpers ---

function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value)
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// --- Status Timeline ---

const TIMELINE_STEPS: { status: AdminOrderStatus; label: string; icon: React.ElementType }[] = [
  { status: 'PENDING', label: 'Pendente', icon: Clock },
  { status: 'CONFIRMED', label: 'Confirmado', icon: CheckCircle },
  { status: 'PRODUCTION', label: 'Em Produção', icon: Package },
  { status: 'SHIPPED', label: 'Enviado', icon: Truck },
  { status: 'DELIVERED', label: 'Entregue', icon: PackageCheck },
]

const STATUS_ORDER: AdminOrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'PRODUCTION',
  'SHIPPED',
  'DELIVERED',
]

interface StatusTimelineProps {
  currentStatus: AdminOrderStatus
}

function StatusTimeline({ currentStatus }: StatusTimelineProps) {
  const currentIndex = STATUS_ORDER.indexOf(currentStatus)

  return (
    <ol className="flex w-full items-center" aria-label="Progresso do pedido">
      {TIMELINE_STEPS.map((step, index) => {
        const isDone = index < currentIndex
        const isActive = index === currentIndex
        const Icon = step.icon

        return (
          <li key={step.status} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1">
              <div
                className={[
                  'flex h-9 w-9 items-center justify-center rounded-full border-2 transition-colors',
                  isDone
                    ? 'border-green-500 bg-green-500 text-white'
                    : isActive
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-muted bg-muted text-muted-foreground',
                ].join(' ')}
                aria-current={isActive ? 'step' : undefined}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <span
                className={[
                  'text-xs text-center whitespace-nowrap',
                  isActive ? 'font-semibold text-foreground' : 'text-muted-foreground',
                ].join(' ')}
              >
                {step.label}
              </span>
            </div>
            {index < TIMELINE_STEPS.length - 1 && (
              <div
                className={[
                  'mb-5 h-0.5 flex-1 mx-2',
                  isDone ? 'bg-green-500' : 'bg-muted',
                ].join(' ')}
                aria-hidden="true"
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}

// --- Next Action Button ---

const NEXT_STATUS: Partial<Record<AdminOrderStatus, AdminOrderStatus>> = {
  PENDING: 'CONFIRMED',
  CONFIRMED: 'PRODUCTION',
  PRODUCTION: 'SHIPPED',
  SHIPPED: 'DELIVERED',
}

const NEXT_ACTION_LABELS: Partial<Record<AdminOrderStatus, string>> = {
  PENDING: 'Confirmar pedido',
  CONFIRMED: 'Iniciar produção',
  PRODUCTION: 'Marcar como enviado',
  SHIPPED: 'Confirmar entrega',
}

// --- Skeleton ---

function PageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-56" />
      <Card>
        <CardContent className="py-6 space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </CardContent>
      </Card>
      {[1, 2].map((i) => (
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

export default function AdminOrderDetailPage() {
  const params = useParams()
  const id = typeof params.id === 'string' ? params.id : ''

  const { order, isLoading, error, refetch } = useAdminOrderDetail(id)
  const { updateStatus, isLoading: isUpdating } = useUpdateOrderStatus()

  const [pendingStatus, setPendingStatus] = useState<AdminOrderStatus | null>(null)

  const handleConfirmStatusUpdate = useCallback(async () => {
    if (!pendingStatus || !order) return
    try {
      await updateStatus(order.id, { status: pendingStatus })
      setPendingStatus(null)
      await refetch()
    } catch {
      // error handled by hook
    }
  }, [pendingStatus, order, updateStatus, refetch])

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <PageSkeleton />
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-3xl">
        <Link
          href="/admin/orders"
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
  const nextStatus = NEXT_STATUS[order.status]
  const nextLabel = NEXT_ACTION_LABELS[order.status]

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div>
        <Link
          href="/admin/orders"
          className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para pedidos
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">
              Pedido{' '}
              <span className="font-mono text-muted-foreground">#{shortId}</span>
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Cliente: {order.customer_email}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={order.status} type="order" />
            {nextStatus && nextLabel && (
              <Button
                size="sm"
                onClick={() => setPendingStatus(nextStatus)}
                disabled={isUpdating}
              >
                {nextLabel}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Status do pedido</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <StatusTimeline currentStatus={order.status} />
        </CardContent>
      </Card>

      {/* Order info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Detalhes do pedido</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">ID completo</dt>
              <dd className="font-mono text-xs text-muted-foreground">{order.id}</dd>
            </div>
            <Separator />
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Produto</dt>
              <dd className="font-medium">{order.product_id}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Quantidade</dt>
              <dd className="font-medium">
                {order.quantity.toLocaleString('pt-BR')} un.
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Cotação vinculada</dt>
              <dd>
                <Link
                  href={`/admin/quotations/${order.quotation_id}`}
                  className="font-mono text-xs text-primary hover:underline"
                >
                  {order.quotation_id.slice(0, 8)}...
                </Link>
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Criado em</dt>
              <dd className="font-medium">{formatDate(order.created_at)}</dd>
            </div>
            <Separator />
            <div className="flex justify-between text-base">
              <dt className="font-semibold">Total</dt>
              <dd className="font-bold text-green-700">{formatBRL(order.total)}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Payment */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pagamento</CardTitle>
        </CardHeader>
        <CardContent>
          {order.payment ? (
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge status={order.payment.status} type="payment" />
                </dd>
              </div>
              {order.payment.method && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Método</dt>
                  <dd className="font-medium capitalize">{order.payment.method}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Valor</dt>
                <dd className="font-medium">{formatBRL(order.payment.amount)}</dd>
              </div>
              {order.payment.paid_at && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Pago em</dt>
                  <dd className="font-medium">{formatDate(order.payment.paid_at)}</dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">
              Aguardando pagamento.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Freight */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Frete e entrega</CardTitle>
        </CardHeader>
        <CardContent>
          {order.freight ? (
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge status={order.freight.status} type="freight" />
                </dd>
              </div>
              {order.freight.carrier && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Transportadora</dt>
                  <dd className="font-medium">{order.freight.carrier}</dd>
                </div>
              )}
              {order.freight.tracking_code && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Rastreamento</dt>
                  <dd className="font-mono text-xs">{order.freight.tracking_code}</dd>
                </div>
              )}
              {order.freight.estimated_delivery && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Previsão de entrega</dt>
                  <dd className="font-medium">{order.freight.estimated_delivery}</dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">
              Informações de frete não disponíveis.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Actions: Cancel */}
      {order.status !== 'DELIVERED' && (
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-base text-destructive">
              Zona de risco
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4 text-sm text-muted-foreground">
              Cancelar o pedido é uma ação irreversível e o cliente será notificado.
            </p>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setPendingStatus('PENDING')}
              disabled
              aria-label="Cancelar pedido (indisponível)"
            >
              <XCircle className="mr-2 h-4 w-4" aria-hidden="true" />
              Cancelar pedido
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">
              Cancelamento disponível apenas via suporte interno.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Confirm dialog */}
      <ConfirmDialog
        open={pendingStatus !== null}
        onOpenChange={(open) => !open && setPendingStatus(null)}
        title="Atualizar status do pedido"
        message={`Confirmar a atualização do status para "${pendingStatus ? NEXT_ACTION_LABELS[order.status] ?? pendingStatus : ''}"? Esta ação não pode ser desfeita.`}
        confirmLabel="Confirmar"
        isLoading={isUpdating}
        onConfirm={() => void handleConfirmStatusUpdate()}
      />
    </div>
  )
}
