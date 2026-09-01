'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowLeft,
  CheckCircle,
  FileText,
  SendHorizontal,
  XCircle,
} from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { StatusBadge } from '@/components/admin/status-badge'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import {
  useAdminQuotationDetail,
  useApproveQuotation,
  useRejectQuotation,
} from '@/hooks/use-admin-quotations'
import {
  RejectQuotationSchema,
  type RejectQuotationData,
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
    hour: '2-digit',
    minute: '2-digit',
  })
}

// --- Reject Dialog ---

interface RejectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onReject: (data: RejectQuotationData) => void
  isLoading: boolean
}

function RejectDialog({ open, onOpenChange, onReject, isLoading }: RejectDialogProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RejectQuotationData>({
    resolver: zodResolver(RejectQuotationSchema),
  })

  const handleClose = () => {
    reset()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rejeitar cotação</DialogTitle>
          <DialogDescription>
            Informe o motivo da rejeição. O cliente será notificado.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onReject)} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="reason">Motivo</Label>
            <Input
              id="reason"
              placeholder="Ex: Produto fora de estoque para esta quantidade"
              {...register('reason')}
              aria-describedby={errors.reason ? 'reason-error' : undefined}
            />
            {errors.reason && (
              <p id="reason-error" className="text-xs text-destructive" role="alert">
                {errors.reason.message}
              </p>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isLoading}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="destructive" disabled={isLoading} aria-busy={isLoading}>
              {isLoading ? 'Rejeitando...' : 'Rejeitar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// --- Skeleton ---

function PageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-56" />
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

export default function AdminQuotationDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = typeof params.id === 'string' ? params.id : ''

  const { quotation, isLoading, error, refetch } = useAdminQuotationDetail(id)
  const { approve, isLoading: isApproving } = useApproveQuotation()
  const { reject, isLoading: isRejecting } = useRejectQuotation()

  const [showApproveDialog, setShowApproveDialog] = useState(false)
  const [showRejectDialog, setShowRejectDialog] = useState(false)

  const handleApprove = useCallback(async () => {
    if (!quotation) return
    try {
      await approve(quotation.id, {})
      setShowApproveDialog(false)
      await refetch()
    } catch {
      // error handled by hook
    }
  }, [quotation, approve, refetch])

  const handleReject = useCallback(
    async (data: RejectQuotationData) => {
      if (!quotation) return
      try {
        await reject(quotation.id, data)
        setShowRejectDialog(false)
        await refetch()
      } catch {
        // error handled by hook
      }
    },
    [quotation, reject, refetch]
  )

  const handleConvertToOrder = useCallback(() => {
    if (!quotation) return
    // Navega para criação de pedido com cotação pré-selecionada
    router.push(`/admin/orders/create?quotation_id=${quotation.id}`)
  }, [quotation, router])

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <PageSkeleton />
      </div>
    )
  }

  if (error || !quotation) {
    return (
      <div className="mx-auto max-w-3xl">
        <Link
          href="/admin/quotations"
          className="mb-6 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para cotações
        </Link>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-destructive text-sm" role="alert">
              {error ?? 'Cotação não encontrada.'}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const shortId = quotation.id.slice(0, 8)
  const isPending = quotation.status === 'PENDING'
  const isApproved = quotation.status === 'APPROVED'

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div>
        <Link
          href="/admin/quotations"
          className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para cotações
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">
              Cotação{' '}
              <span className="font-mono text-muted-foreground">#{shortId}</span>
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Cliente: {quotation.customer_email}
            </p>
          </div>
          <StatusBadge status={quotation.status} type="quotation" />
        </div>
      </div>

      {/* Actions */}
      {(isPending || isApproved) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ações</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {isPending && (
              <>
                <Button
                  size="sm"
                  className="gap-2"
                  onClick={() => setShowApproveDialog(true)}
                  disabled={isApproving || isRejecting}
                >
                  <CheckCircle className="h-4 w-4" aria-hidden="true" />
                  Aprovar cotação
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-2 text-muted-foreground"
                  onClick={() => {/* Envio de lembrete — integrar com Resend */}}
                  disabled
                  aria-label="Enviar para cliente (em breve)"
                >
                  <SendHorizontal className="h-4 w-4" aria-hidden="true" />
                  Enviar para cliente
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  className="gap-2"
                  onClick={() => setShowRejectDialog(true)}
                  disabled={isApproving || isRejecting}
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  Rejeitar cotação
                </Button>
              </>
            )}
            {isApproved && (
              <Button
                size="sm"
                className="gap-2"
                onClick={handleConvertToOrder}
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                Converter para pedido
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Quotation details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Detalhes da cotação</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">ID completo</dt>
              <dd className="font-mono text-xs text-muted-foreground">{quotation.id}</dd>
            </div>
            <Separator />
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Produto</dt>
              <dd className="font-medium">{quotation.product_id}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Quantidade</dt>
              <dd className="font-medium">
                {quotation.quantity.toLocaleString('pt-BR')} un.
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">CEP de entrega</dt>
              <dd className="font-mono">{quotation.cep}</dd>
            </div>
            {quotation.customer_phone && (
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Telefone</dt>
                <dd className="font-medium">{quotation.customer_phone}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Criado em</dt>
              <dd className="font-medium">{formatDate(quotation.created_at)}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Pricing breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Valores</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Preço unitário</dt>
              <dd className="font-medium tabular-nums">{formatBRL(quotation.unit_price)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="font-medium tabular-nums">{formatBRL(quotation.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Frete</dt>
              <dd className="font-medium tabular-nums">{formatBRL(quotation.freight_cost)}</dd>
            </div>
            <Separator />
            <div className="flex justify-between text-base">
              <dt className="font-semibold">Total</dt>
              <dd className="font-bold text-green-700 tabular-nums">
                {formatBRL(quotation.total)}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Notes */}
      {quotation.notes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Observações do cliente</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
              {quotation.notes}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Approve confirm dialog */}
      <ConfirmDialog
        open={showApproveDialog}
        onOpenChange={setShowApproveDialog}
        title="Aprovar cotação"
        message="Ao aprovar, o cliente será notificado por e-mail e poderá realizar o pagamento. Confirmar?"
        confirmLabel="Aprovar"
        isLoading={isApproving}
        onConfirm={() => void handleApprove()}
      />

      {/* Reject dialog with reason */}
      <RejectDialog
        open={showRejectDialog}
        onOpenChange={setShowRejectDialog}
        onReject={(data) => void handleReject(data)}
        isLoading={isRejecting}
      />
    </div>
  )
}
