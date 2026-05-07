import { cn } from '@/lib/utils'
import type {
  AdminOrderStatus,
  FreightStatus,
  PaymentStatus,
  QuotationStatus,
  UserRole,
} from '@/lib/admin-validators'

interface StatusBadgeProps {
  status: string
  type: 'quotation' | 'order' | 'payment' | 'freight' | 'role'
  className?: string
}

const QUOTATION_STYLES: Record<QuotationStatus, string> = {
  PENDING: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  APPROVED: 'bg-green-100 text-green-800 border-green-200',
  REJECTED: 'bg-red-100 text-red-800 border-red-200',
}

const QUOTATION_LABELS: Record<QuotationStatus, string> = {
  PENDING: 'Pendente',
  APPROVED: 'Aprovada',
  REJECTED: 'Rejeitada',
}

const ORDER_STYLES: Record<AdminOrderStatus, string> = {
  PENDING: 'bg-gray-100 text-gray-700 border-gray-200',
  CONFIRMED: 'bg-blue-100 text-blue-800 border-blue-200',
  PRODUCTION: 'bg-orange-100 text-orange-800 border-orange-200',
  SHIPPED: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  DELIVERED: 'bg-green-100 text-green-800 border-green-200',
}

const ORDER_LABELS: Record<AdminOrderStatus, string> = {
  PENDING: 'Pendente',
  CONFIRMED: 'Confirmado',
  PRODUCTION: 'Em Produção',
  SHIPPED: 'Enviado',
  DELIVERED: 'Entregue',
}

const PAYMENT_STYLES: Record<PaymentStatus, string> = {
  PENDING: 'bg-gray-100 text-gray-700 border-gray-200',
  COMPLETED: 'bg-green-100 text-green-800 border-green-200',
  FAILED: 'bg-red-100 text-red-800 border-red-200',
  REFUNDED: 'bg-yellow-100 text-yellow-800 border-yellow-200',
}

const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  PENDING: 'Pendente',
  COMPLETED: 'Pago',
  FAILED: 'Falhou',
  REFUNDED: 'Reembolsado',
}

const FREIGHT_STYLES: Record<FreightStatus, string> = {
  QUOTED: 'bg-blue-100 text-blue-800 border-blue-200',
  IN_TRANSIT: 'bg-orange-100 text-orange-800 border-orange-200',
  DELIVERED: 'bg-green-100 text-green-800 border-green-200',
}

const FREIGHT_LABELS: Record<FreightStatus, string> = {
  QUOTED: 'Cotado',
  IN_TRANSIT: 'Em Trânsito',
  DELIVERED: 'Entregue',
}

const ROLE_STYLES: Record<UserRole, string> = {
  ADMIN: 'bg-purple-100 text-purple-800 border-purple-200',
  MANAGER: 'bg-blue-100 text-blue-800 border-blue-200',
  OPERATOR: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  VIEWER: 'bg-gray-100 text-gray-700 border-gray-200',
  CUSTOMER: 'bg-green-100 text-green-800 border-green-200',
}

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Admin',
  MANAGER: 'Gerente',
  OPERATOR: 'Operador',
  VIEWER: 'Visualizador',
  CUSTOMER: 'Cliente',
}

function getStyleAndLabel(
  status: string,
  type: StatusBadgeProps['type']
): { style: string; label: string } {
  switch (type) {
    case 'quotation': {
      const s = status as QuotationStatus
      return {
        style:
          QUOTATION_STYLES[s] ?? 'bg-gray-100 text-gray-700 border-gray-200',
        label: QUOTATION_LABELS[s] ?? status,
      }
    }
    case 'order': {
      const s = status as AdminOrderStatus
      return {
        style: ORDER_STYLES[s] ?? 'bg-gray-100 text-gray-700 border-gray-200',
        label: ORDER_LABELS[s] ?? status,
      }
    }
    case 'payment': {
      const s = status as PaymentStatus
      return {
        style:
          PAYMENT_STYLES[s] ?? 'bg-gray-100 text-gray-700 border-gray-200',
        label: PAYMENT_LABELS[s] ?? status,
      }
    }
    case 'freight': {
      const s = status as FreightStatus
      return {
        style:
          FREIGHT_STYLES[s] ?? 'bg-gray-100 text-gray-700 border-gray-200',
        label: FREIGHT_LABELS[s] ?? status,
      }
    }
    case 'role': {
      const s = status as UserRole
      return {
        style: ROLE_STYLES[s] ?? 'bg-gray-100 text-gray-700 border-gray-200',
        label: ROLE_LABELS[s] ?? status,
      }
    }
  }
}

export function StatusBadge({ status, type, className }: StatusBadgeProps) {
  const { style, label } = getStyleAndLabel(status, type)

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        style,
        className
      )}
    >
      {label}
    </span>
  )
}
