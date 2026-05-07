'use client'

import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { get, post } from '@/lib/api-client'
import {
  AdminQuotationDetailSchema,
  AdminQuotationListResponseSchema,
  type AdminQuotationDetail,
  type AdminQuotationListResponse,
  type AdminQuotationSummary,
  type ApproveQuotationData,
  type QuotationStatus,
  type RejectQuotationData,
} from '@/lib/admin-validators'

interface QuotationFilters {
  status?: QuotationStatus
  start_date?: string
  end_date?: string
  search?: string
  page?: number
  page_size?: number
}

interface UseAdminQuotationsReturn {
  data: AdminQuotationListResponse | null
  quotations: AdminQuotationSummary[]
  isLoading: boolean
  error: string | null
  refetch: () => Promise<void>
}

export function useAdminQuotations(
  filters: QuotationFilters = {}
): UseAdminQuotationsReturn {
  const [data, setData] = useState<AdminQuotationListResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchQuotations = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams()
      if (filters.status) params.set('status', filters.status)
      if (filters.start_date) params.set('start_date', filters.start_date)
      if (filters.end_date) params.set('end_date', filters.end_date)
      if (filters.search) params.set('search', filters.search)
      if (filters.page) params.set('page', String(filters.page))
      if (filters.page_size) params.set('page_size', String(filters.page_size))

      const queryString = params.toString()
      const url = `/api/admin/quotations${queryString ? `?${queryString}` : ''}`

      const raw = await get<unknown>(url)
      const parsed = AdminQuotationListResponseSchema.safeParse(raw)

      if (!parsed.success) {
        throw new Error('Resposta inválida do servidor')
      }

      setData(parsed.data)
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data?.detail ?? 'Erro ao buscar cotações')
        : err instanceof Error
          ? err.message
          : 'Erro inesperado'

      setError(message)
    } finally {
      setIsLoading(false)
    }
  }, [
    filters.status,
    filters.start_date,
    filters.end_date,
    filters.search,
    filters.page,
    filters.page_size,
  ])

  useEffect(() => {
    void fetchQuotations()
  }, [fetchQuotations])

  return {
    data,
    quotations: data?.items ?? [],
    isLoading,
    error,
    refetch: fetchQuotations,
  }
}

// --- Quotation detail ---

interface UseAdminQuotationDetailReturn {
  quotation: AdminQuotationDetail | null
  isLoading: boolean
  error: string | null
  refetch: () => Promise<void>
}

export function useAdminQuotationDetail(
  id: string
): UseAdminQuotationDetailReturn {
  const [quotation, setQuotation] = useState<AdminQuotationDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchQuotation = useCallback(async () => {
    if (!id) return

    setIsLoading(true)
    setError(null)

    try {
      const raw = await get<unknown>(`/api/admin/quotations/${id}`)
      const parsed = AdminQuotationDetailSchema.safeParse(raw)

      if (!parsed.success) {
        throw new Error('Resposta inválida do servidor')
      }

      setQuotation(parsed.data)
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.status === 404
          ? 'Cotação não encontrada'
          : (err.response?.data?.detail ?? 'Erro ao buscar cotação')
        : err instanceof Error
          ? err.message
          : 'Erro inesperado'

      setError(message)
    } finally {
      setIsLoading(false)
    }
  }, [id])

  useEffect(() => {
    void fetchQuotation()
  }, [fetchQuotation])

  return { quotation, isLoading, error, refetch: fetchQuotation }
}

// --- Approve quotation ---

interface UseApproveQuotationReturn {
  approve: (id: string, data: ApproveQuotationData) => Promise<void>
  isLoading: boolean
  error: string | null
}

export function useApproveQuotation(): UseApproveQuotationReturn {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const approve = useCallback(
    async (id: string, data: ApproveQuotationData) => {
      setIsLoading(true)
      setError(null)

      try {
        await post(`/api/admin/quotations/${id}/approve`, data)
      } catch (err) {
        const message = axios.isAxiosError(err)
          ? (err.response?.data?.detail ?? 'Erro ao aprovar cotação')
          : err instanceof Error
            ? err.message
            : 'Erro inesperado'

        setError(message)
        throw err
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  return { approve, isLoading, error }
}

// --- Reject quotation ---

interface UseRejectQuotationReturn {
  reject: (id: string, data: RejectQuotationData) => Promise<void>
  isLoading: boolean
  error: string | null
}

export function useRejectQuotation(): UseRejectQuotationReturn {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reject = useCallback(
    async (id: string, data: RejectQuotationData) => {
      setIsLoading(true)
      setError(null)

      try {
        await post(`/api/admin/quotations/${id}/reject`, data)
      } catch (err) {
        const message = axios.isAxiosError(err)
          ? (err.response?.data?.detail ?? 'Erro ao rejeitar cotação')
          : err instanceof Error
            ? err.message
            : 'Erro inesperado'

        setError(message)
        throw err
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  return { reject, isLoading, error }
}
