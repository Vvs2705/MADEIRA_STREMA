import { CheckCircle2, Circle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ORDER_STATUSES, type OrderStatus } from '@/lib/validators'

const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Aguardando confirmação',
  CONFIRMED: 'Pedido confirmado',
  PRODUCTION: 'Em produção',
  SHIPPED: 'Enviado para entrega',
  DELIVERED: 'Entregue',
  CANCELLED: 'Cancelado',
}

// Statuses que compõem o fluxo normal (exceto CANCELLED)
const FLOW_STATUSES = ORDER_STATUSES.filter(
  (s): s is Exclude<OrderStatus, 'CANCELLED'> => s !== 'CANCELLED'
)

interface OrderTimelineProps {
  currentStatus: OrderStatus
}

export function OrderTimeline({ currentStatus }: OrderTimelineProps) {
  if (currentStatus === 'CANCELLED') {
    return (
      <p className="text-sm text-destructive font-medium">Pedido cancelado</p>
    )
  }

  const currentIndex = FLOW_STATUSES.indexOf(
    currentStatus as Exclude<OrderStatus, 'CANCELLED'>
  )

  return (
    <ol aria-label="Progresso do pedido" className="space-y-3">
      {FLOW_STATUSES.map((status, index) => {
        const isDone = index <= currentIndex
        const isCurrent = index === currentIndex

        return (
          <li key={status} className="flex items-center gap-3">
            {isDone ? (
              <CheckCircle2
                className="h-5 w-5 shrink-0 text-green-600"
                aria-hidden="true"
              />
            ) : (
              <Circle
                className="h-5 w-5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            )}
            <span
              className={cn(
                'text-sm',
                isCurrent && 'font-semibold text-foreground',
                !isDone && 'text-muted-foreground'
              )}
              aria-current={isCurrent ? 'step' : undefined}
            >
              {STATUS_LABELS[status]}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
