'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import {
  BarChart3,
  CheckCircle,
  ClipboardList,
  DollarSign,
  Package,
  Truck,
} from 'lucide-react'
import { KPICard } from '@/components/admin/kpi-card'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/admin/status-badge'
import { useAdminDashboard } from '@/hooks/use-admin-reports'
import { type QuotationStatus } from '@/lib/admin-validators'

function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value)
}

function formatPercent(value: number, total: number): string {
  if (total === 0) return '0%'
  return `${Math.round((value / total) * 100)}%`
}

export default function AdminDashboardPage() {
  const { kpis, isLoading, error, refetch } = useAdminDashboard()

  useEffect(() => {
    void refetch()
  }, [refetch])

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <p className="text-destructive">{error}</p>
        <Button variant="outline" onClick={() => void refetch()}>
          Tentar novamente
        </Button>
      </div>
    )
  }

  const approvedPercent = kpis
    ? formatPercent(kpis.approved_quotations, kpis.total_quotations)
    : '—'

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Dashboard</h2>
        <p className="text-muted-foreground">
          Visão geral das operações da Strema.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KPICard
          label="Total de Cotações"
          value={isLoading ? '...' : (kpis?.total_quotations ?? 0)}
          subText={`${approvedPercent} aprovadas`}
          icon={ClipboardList}
        />
        <KPICard
          label="Receita Total"
          value={isLoading ? '...' : formatBRL(kpis?.total_revenue ?? 0)}
          icon={DollarSign}
        />
        <KPICard
          label="Aguardando Aprovação"
          value={isLoading ? '...' : (kpis?.pending_approvals ?? 0)}
          subText={
            kpis && kpis.pending_approvals > 0
              ? 'Requer atenção'
              : 'Tudo em dia'
          }
          trend={
            kpis && kpis.pending_approvals > 0 ? 'down' : 'up'
          }
          icon={CheckCircle}
        />
        <KPICard
          label="Envios em Trânsito"
          value={isLoading ? '...' : (kpis?.shipments_in_transit ?? 0)}
          icon={Truck}
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Quotations by status */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cotações por Status</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="h-4 w-4 rounded-full bg-muted animate-pulse" />
                    <div className="h-4 w-full rounded bg-muted animate-pulse" />
                  </div>
                ))}
              </div>
            ) : kpis?.quotations_by_status.length ? (
              <ul className="space-y-3" role="list">
                {kpis.quotations_by_status.map(({ status, count }) => (
                  <li key={status} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <StatusBadge status={status} type="quotation" />
                    </div>
                    <span className="font-semibold tabular-nums">{count}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Nenhum dado disponível.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Recent activity summary */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Atividade Recente</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="h-4 w-16 rounded bg-muted animate-pulse" />
                    <div className="h-4 w-full rounded bg-muted animate-pulse" />
                  </div>
                ))}
              </div>
            ) : kpis?.quotations_by_date.length ? (
              <ul className="space-y-2" role="list">
                {kpis.quotations_by_date.slice(-7).map(({ date, count }) => (
                  <li
                    key={date}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-muted-foreground">
                      {new Date(date).toLocaleDateString('pt-BR')}
                    </span>
                    <span className="font-medium tabular-nums">
                      {count} cotação{count !== 1 ? 'ões' : ''}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Nenhuma atividade recente.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ações Rápidas</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/admin/quotations?status=PENDING">
              <ClipboardList className="mr-2 h-4 w-4" aria-hidden="true" />
              Revisar cotações pendentes
              {kpis && kpis.pending_approvals > 0 && (
                <span className="ml-2 rounded-full bg-primary-foreground/20 px-1.5 py-0.5 text-xs font-bold">
                  {kpis.pending_approvals}
                </span>
              )}
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/admin/orders?status=SHIPPED">
              <Truck className="mr-2 h-4 w-4" aria-hidden="true" />
              Ver envios em trânsito
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/admin/reports/quotations">
              <BarChart3 className="mr-2 h-4 w-4" aria-hidden="true" />
              Relatórios
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/admin/orders">
              <Package className="mr-2 h-4 w-4" aria-hidden="true" />
              Todos os pedidos
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
