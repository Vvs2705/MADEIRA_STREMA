import { Badge, type BadgeProps } from '@/components/ui/badge'
import { type OrderStatus } from '@/lib/validators'

const STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; variant: BadgeProps['variant'] }
> = {
  PENDING: { label: 'Pendente', variant: 'warning' },
  PROCESSING: { label: 'Processando', variant: 'secondary' },
  SHIPPED: { label: 'Enviado', variant: 'outline' },
  DELIVERED: { label: 'Entregue', variant: 'success' },
  CANCELLED: { label: 'Cancelado', variant: 'error' },
}

interface OrderStatusBadgeProps {
  status: OrderStatus
  className?: string
}

export function OrderStatusBadge({ status, className }: OrderStatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? { label: status, variant: 'secondary' as const }

  return (
    <Badge variant={config.variant} className={className}>
      {config.label}
    </Badge>
  )
}
