'use client'

import { useCallback, useState } from 'react'
import {
  BarChart3,
  DollarSign,
  FileSearch,
  TrendingUp,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { KPICard } from '@/components/admin/kpi-card'
import { StatusBadge } from '@/components/admin/status-badge'
import { useQuotationsReport } from '@/hooks/use-admin-reports'
import type {
  QuotationStatus,
  QuotationsReportFilters,
} from '@/lib/admin-validators'

// --- Helpers ---

function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value)
}

function formatPercent(value: number, total: number): string {
  if (total === 0) return '0%'
  return `${((value / total) * 100).toFixed(1)}%`
}

// --- Bar chart (CSS-based, no extra lib) ---

interface StatusBarProps {
  status: QuotationStatus
  count: number
  total: number
  totalValue: number
}

function StatusBar({ status, count, total, totalValue }: StatusBarProps) {
  const pct = total > 0 ? (count / total) * 100 : 0
  const colorMap: Record<QuotationStatus, string> = {
    PENDING: 'bg-yellow-400',
    APPROVED: 'bg-green-500',
    REJECTED: 'bg-red-400',
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-2">
          <StatusBadge status={status} type="quotation" />
          <span className="font-medium tabular-nums">{count}</span>
        </div>
        <span className="text-muted-foreground tabular-nums">
          {formatBRL(totalValue)}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={['h-full rounded-full transition-all', colorMap[status]].join(' ')}
          style={{ width: `${pct}%` }}
          role="progressbar"
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${status}: ${Math.round(pct)}%`}
        />
      </div>
      <p className="text-xs text-muted-foreground text-right">
        {formatPercent(count, total)}
      </p>
    </div>
  )
}

// --- Filters form ---

interface FiltersState {
  start_date: string
  end_date: string
  status: QuotationStatus | 'ALL'
}

// --- Page ---

export default function QuotationsReportPage() {
  const { report, isLoading, error, fetchReport } = useQuotationsReport()

  const [filters, setFilters] = useState<FiltersState>({
    start_date: '',
    end_date: '',
    status: 'ALL',
  })

  const handleGenerate = useCallback(() => {
    const params: QuotationsReportFilters = {}
    if (filters.start_date) params.start_date = filters.start_date
    if (filters.end_date) params.end_date = filters.end_date
    if (filters.status !== 'ALL') params.status = filters.status
    void fetchReport(params)
  }, [filters, fetchReport])

  // Load on first render
  const [initialized, setInitialized] = useState(false)
  if (!initialized) {
    setInitialized(true)
    void fetchReport({})
  }

  const conversionRate =
    report && report.total > 0
      ? formatPercent(
          report.by_status.find((s) => s.status === 'APPROVED')?.count ?? 0,
          report.total
        )
      : '—'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Relatório de Cotações</h2>
        <p className="text-muted-foreground">
          Analise o desempenho das cotações por período e status.
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="start_date">Data inicial</Label>
              <Input
                id="start_date"
                type="date"
                className="w-40"
                value={filters.start_date}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, start_date: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="end_date">Data final</Label>
              <Input
                id="end_date"
                type="date"
                className="w-40"
                value={filters.end_date}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, end_date: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="status_filter">Status</Label>
              <Select
                value={filters.status}
                onValueChange={(val) =>
                  setFilters((f) => ({
                    ...f,
                    status: val as QuotationStatus | 'ALL',
                  }))
                }
              >
                <SelectTrigger id="status_filter" className="w-44">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos</SelectItem>
                  <SelectItem value="PENDING">Pendente</SelectItem>
                  <SelectItem value="APPROVED">Aprovada</SelectItem>
                  <SelectItem value="REJECTED">Rejeitada</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button onClick={handleGenerate} disabled={isLoading} className="gap-2">
              <FileSearch className="h-4 w-4" aria-hidden="true" />
              {isLoading ? 'Gerando...' : 'Gerar relatório'}
            </Button>
          </div>

          {(report?.start_date || report?.end_date) && (
            <p className="mt-3 text-xs text-muted-foreground">
              Período:{' '}
              {report.start_date
                ? new Date(report.start_date).toLocaleDateString('pt-BR')
                : 'início'}{' '}
              até{' '}
              {report.end_date
                ? new Date(report.end_date).toLocaleDateString('pt-BR')
                : 'hoje'}
            </p>
          )}
        </CardContent>
      </Card>

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KPICard
          label="Total de cotações"
          value={isLoading ? '...' : (report?.total ?? 0)}
          icon={BarChart3}
        />
        <KPICard
          label="Valor total gerado"
          value={isLoading ? '...' : formatBRL(report?.total_value ?? 0)}
          icon={DollarSign}
          trend="up"
        />
        <KPICard
          label="Taxa de conversão"
          value={isLoading ? '...' : conversionRate}
          subText="Cotações aprovadas"
          icon={TrendingUp}
          trend="up"
        />
        <KPICard
          label="Valor médio"
          value={isLoading ? '...' : formatBRL(report?.average_value ?? 0)}
          icon={DollarSign}
        />
      </div>

      {/* Status breakdown chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Distribuição por status</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="space-y-1">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-2 w-full" />
                </div>
              ))}
            </div>
          ) : report?.by_status.length ? (
            <div className="space-y-5">
              {report.by_status.map(({ status, count, total_value }) => (
                <StatusBar
                  key={status}
                  status={status}
                  count={count}
                  total={report.total}
                  totalValue={total_value}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nenhum dado disponível. Gere o relatório acima.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Detailed table */}
      {report && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Resumo detalhado</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label="Tabela de resumo por status">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 text-right font-medium">Quantidade</th>
                    <th className="pb-3 text-right font-medium">% do total</th>
                    <th className="pb-3 text-right font-medium">Valor total</th>
                    <th className="pb-3 text-right font-medium">Valor médio</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {report.by_status.map(({ status, count, total_value }) => (
                    <tr key={status}>
                      <td className="py-3">
                        <StatusBadge status={status} type="quotation" />
                      </td>
                      <td className="py-3 text-right tabular-nums font-medium">
                        {count}
                      </td>
                      <td className="py-3 text-right tabular-nums text-muted-foreground">
                        {formatPercent(count, report.total)}
                      </td>
                      <td className="py-3 text-right tabular-nums font-medium">
                        {formatBRL(total_value)}
                      </td>
                      <td className="py-3 text-right tabular-nums text-muted-foreground">
                        {count > 0 ? formatBRL(total_value / count) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t font-semibold">
                  <tr>
                    <td className="pt-3">Total</td>
                    <td className="pt-3 text-right tabular-nums">{report.total}</td>
                    <td className="pt-3 text-right text-muted-foreground">100%</td>
                    <td className="pt-3 text-right tabular-nums text-green-700">
                      {formatBRL(report.total_value)}
                    </td>
                    <td className="pt-3 text-right tabular-nums text-muted-foreground">
                      {formatBRL(report.average_value)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
