'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Eye } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DataTable, type ColumnDef } from '@/components/admin/data-table'
import { StatusBadge } from '@/components/admin/status-badge'
import { useAdminOrders } from '@/hooks/use-admin-orders'
import type {
  AdminOrderStatus,
  AdminOrderSummary,
  PaymentStatus,
} from '@/lib/admin-validators'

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
  })
}

function truncateId(id: string): string {
  return id.slice(0, 8) + '...'
}

// --- Page ---

export default function AdminOrdersPage() {
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<AdminOrderStatus | 'ALL'>('ALL')
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | 'ALL'>('ALL')

  const { orders, data, isLoading, error } = useAdminOrders({
    status: statusFilter !== 'ALL' ? statusFilter : undefined,
    payment_status: paymentFilter !== 'ALL' ? paymentFilter : undefined,
    page,
    page_size: 10,
  })

  const columns: ColumnDef<AdminOrderSummary>[] = [
    {
      key: 'id',
      header: 'ID',
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground" title={row.id}>
          {truncateId(row.id)}
        </span>
      ),
    },
    {
      key: 'customer_email',
      header: 'Cliente',
      cell: (row) => <span className="text-sm">{row.customer_email}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (row) => <StatusBadge status={row.status} type="order" />,
    },
    {
      key: 'payment_status',
      header: 'Pagamento',
      cell: (row) => <StatusBadge status={row.payment_status} type="payment" />,
    },
    {
      key: 'total',
      header: 'Total',
      cell: (row) => (
        <span className="font-medium tabular-nums">{formatBRL(row.total)}</span>
      ),
      className: 'text-right',
    },
    {
      key: 'created_at',
      header: 'Data',
      cell: (row) => (
        <span className="text-sm text-muted-foreground">
          {formatDate(row.created_at)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      cell: (row) => (
        <Button variant="ghost" size="sm" asChild aria-label="Ver detalhes do pedido">
          <Link href={`/admin/orders/${row.id}`}>
            <Eye className="h-4 w-4" />
          </Link>
        </Button>
      ),
      className: 'w-16',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Pedidos</h2>
        <p className="text-muted-foreground">
          Acompanhe e atualize o status dos pedidos dos clientes.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={statusFilter}
          onValueChange={(val) => {
            setStatusFilter(val as AdminOrderStatus | 'ALL')
            setPage(1)
          }}
        >
          <SelectTrigger className="w-48" aria-label="Filtrar por status do pedido">
            <SelectValue placeholder="Todos os status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os status</SelectItem>
            <SelectItem value="PENDING">Pendente</SelectItem>
            <SelectItem value="CONFIRMED">Confirmado</SelectItem>
            <SelectItem value="PRODUCTION">Em Produção</SelectItem>
            <SelectItem value="SHIPPED">Enviado</SelectItem>
            <SelectItem value="DELIVERED">Entregue</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={paymentFilter}
          onValueChange={(val) => {
            setPaymentFilter(val as PaymentStatus | 'ALL')
            setPage(1)
          }}
        >
          <SelectTrigger className="w-48" aria-label="Filtrar por status de pagamento">
            <SelectValue placeholder="Todos os pagamentos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os pagamentos</SelectItem>
            <SelectItem value="PENDING">Aguardando pagamento</SelectItem>
            <SelectItem value="COMPLETED">Pago</SelectItem>
            <SelectItem value="FAILED">Falhou</SelectItem>
            <SelectItem value="REFUNDED">Reembolsado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <DataTable
        columns={columns}
        data={orders}
        isLoading={isLoading}
        emptyMessage="Nenhum pedido encontrado."
        getRowKey={(row) => row.id}
        pagination={
          data
            ? {
                page,
                totalPages: data.total_pages,
                onPageChange: setPage,
              }
            : undefined
        }
      />
    </div>
  )
}
