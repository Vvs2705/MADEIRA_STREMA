'use client'

import { useCallback, useState } from 'react'
import axios from 'axios'
import { get } from '@/lib/api-client'
import {
  DashboardKPIsSchema,
  QuotationsReportResponseSchema,
  type DashboardKPIs,
  type QuotationsReportFilters,
  type QuotationsReportResponse,
} from '@/lib/admin-validators'

// --- Dashboard KPIs ---

interface UseAdminDashboardReturn {
  kpis: DashboardKPIs | null
  isLoading: boolean
  error: string | null
  refetch: () => Promise<void>
}

export function useAdminDashboard(): UseAdminDashboardReturn {
  const [kpis, setKpis] = useState<DashboardKPIs | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchKpis = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const raw = await get<unknown>('/api/admin/dashboard')
      const parsed = DashboardKPIsSchema.safeParse(raw)

      if (!parsed.success) {
        throw new Error('Resposta inválida do servidor')
      }

      setKpis(parsed.data)
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data?.detail ?? 'Erro ao buscar dados do dashboard')
        : err instanceof Error
          ? err.message
          : 'Erro inesperado'

      setError(message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  return { kpis, isLoading, error, refetch: fetchKpis }
}

// --- Quotations report ---

interface UseQuotationsReportReturn {
  report: QuotationsReportResponse | null
  isLoading: boolean
  error: string | null
  fetchReport: (filters: QuotationsReportFilters) => Promise<void>
}

export function useQuotationsReport(): UseQuotationsReportReturn {
  const [report, setReport] = useState<QuotationsReportResponse | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchReport = useCallback(
    async (filters: QuotationsReportFilters) => {
      setIsLoading(true)
      setError(null)

      try {
        const params = new URLSearchParams()
        if (filters.start_date) params.set('start_date', filters.start_date)
        if (filters.end_date) params.set('end_date', filters.end_date)
        if (filters.status) params.set('status', filters.status)

        const queryString = params.toString()
        const url = `/api/admin/reports/quotations${queryString ? `?${queryString}` : ''}`

        const raw = await get<unknown>(url)
        const parsed = QuotationsReportResponseSchema.safeParse(raw)

        if (!parsed.success) {
          throw new Error('Resposta inválida do servidor')
        }

        setReport(parsed.data)
      } catch (err) {
        const message = axios.isAxiosError(err)
          ? (err.response?.data?.detail ?? 'Erro ao gerar relatório')
          : err instanceof Error
            ? err.message
            : 'Erro inesperado'

        setError(message)
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  return { report, isLoading, error, fetchReport }
}
