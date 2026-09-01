'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { CheckCircle, Eye, Search, XCircle } from 'lucide-react'
import { DataTable, type ColumnDef } from '@/components/admin/data-table'
import { StatusBadge } from '@/components/admin/status-badge'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  useAdminQuotations,
  useApproveQuotation,
  useRejectQuotation,
} from '@/hooks/use-admin-quotations'
import type {
  AdminQuotationSummary,
  QuotationStatus,
} from '@/lib/admin-validators'

function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value)
}

function truncateId(id: string): string {
  return id.slice(0, 8) + '...'
}

export default function AdminQuotationsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<QuotationStatus | 'ALL'>(
    (searchParams.get('status') as QuotationStatus) ?? 'ALL'
  )
  const [searchValue, setSearchValue] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  const [approveTarget, setApproveTarget] = useState<string | null>(null)
  const [rejectTarget, setRejectTarget] = useState<string | null>(null)

  const { quotations, data, isLoading, error, refetch } = useAdminQuotations({
    status: statusFilter !== 'ALL' ? statusFilter : undefined,
    search: searchQuery || undefined,
    page,
    page_size: 10,
  })

  const { approve, isLoading: isApproving } = useApproveQuotation()
  const { reject, isLoading: isRejecting } = useRejectQuotation()

  const handleApprove = useCallback(async () => {
    if (!approveTarget) return
    await approve(approveTarget, {})
    setApproveTarget(null)
    void refetch()
  }, [approveTarget, approve, refetch])

  const handleReject = useCallback(async () => {
    if (!rejectTarget) return
    // Reject without reason via quick-action — for reason input, go to detail page
    await reject(rejectTarget, { reason: 'Rejeitado pelo administrador' })
    setRejectTarget(null)
    void refetch()
  }, [rejectTarget, reject, refetch])

  const columns: ColumnDef<AdminQuotationSummary>[] = [
    {
      key: 'id',
      header: 'ID',
      cell: (row) => (
        <span
          className="font-mono text-xs text-muted-foreground"
          title={row.id}
        >
          {truncateId(row.id)}
        </span>
      ),
    },
    {
      key: 'customer_email',
      header: 'Cliente',
      cell: (row) => (
        <span className="text-sm">{row.customer_email}</span>
      ),
    },
    {
      key: 'product_id',
      header: 'Produto',
      cell: (row) => (
        <span className="text-sm">{row.product_id}</span>
      ),
    },
    {
      key: 'quantity',
      header: 'Qtd.',
      cell: (row) => (
        <span className="tabular-nums">{row.quantity.toLocaleString('pt-BR')}</span>
      ),
      className: 'text-right',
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
      key: 'status',
      header: 'Status',
      cell: (row) => <StatusBadge status={row.status} type="quotation" />,
    },
    {
      key: 'actions',
      header: 'Ações',
      cell: (row) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" asChild aria-label="Ver detalhes">
            <Link href={`/admin/quotations/${row.id}`}>
              <Eye className="h-4 w-4" />
            </Link>
          </Button>
          {row.status === 'PENDING' && (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="text-green-600 hover:text-green-700 hover:bg-green-50"
                onClick={() => setApproveTarget(row.id)}
                aria-label="Aprovar cotação"
              >
                <CheckCircle className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                onClick={() => setRejectTarget(row.id)}
                aria-label="Rejeitar cotação"
              >
                <XCircle className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Cotações</h2>
          <p className="text-muted-foreground">
            Gerencie e aprove as cotações dos clientes.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            placeholder="Buscar por e-mail..."
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setSearchQuery(searchValue)
                setPage(1)
              }
            }}
            className="pl-9"
            aria-label="Buscar cotações por e-mail"
          />
        </div>

        <Select
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter(value as QuotationStatus | 'ALL')
            setPage(1)
            router.replace(
              value !== 'ALL' ? `/admin/quotations?status=${value}` : '/admin/quotations'
            )
          }}
        >
          <SelectTrigger className="w-44" aria-label="Filtrar por status">
            <SelectValue placeholder="Todos os status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os status</SelectItem>
            <SelectItem value="PENDING">Pendente</SelectItem>
            <SelectItem value="APPROVED">Aprovada</SelectItem>
            <SelectItem value="REJECTED">Rejeitada</SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setSearchQuery(searchValue)
            setPage(1)
          }}
        >
          Aplicar
        </Button>
      </div>

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <DataTable
        columns={columns}
        data={quotations}
        isLoading={isLoading}
        emptyMessage="Nenhuma cotação encontrada."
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

      <ConfirmDialog
        open={approveTarget !== null}
        onOpenChange={(open) => !open && setApproveTarget(null)}
        title="Aprovar cotação"
        message="Tem certeza que deseja aprovar esta cotação? O cliente será notificado."
        confirmLabel="Aprovar"
        isLoading={isApproving}
        onConfirm={() => void handleApprove()}
      />

      <ConfirmDialog
        open={rejectTarget !== null}
        onOpenChange={(open) => !open && setRejectTarget(null)}
        title="Rejeitar cotação"
        message="Para rejeitar com um motivo detalhado, acesse a página da cotação. Continuar aqui rejeitará com motivo padrão."
        confirmLabel="Rejeitar"
        variant="destructive"
        isLoading={isRejecting}
        onConfirm={() => void handleReject()}
      />
    </div>
  )
}
