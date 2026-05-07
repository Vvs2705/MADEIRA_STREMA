'use client'

import { useCallback, useState } from 'react'
import axios from 'axios'
import { post } from '@/lib/api-client'
import {
  QuotationResponseSchema,
  type QuotationFormData,
  type QuotationResponse,
} from '@/lib/validators'

interface UseQuotationReturn {
  quotation: QuotationResponse | null
  isLoading: boolean
  error: string | null
  createQuotation: (data: QuotationFormData) => Promise<QuotationResponse>
  reset: () => void
}

export function useQuotation(): UseQuotationReturn {
  const [quotation, setQuotation] = useState<QuotationResponse | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const createQuotation = useCallback(
    async (data: QuotationFormData): Promise<QuotationResponse> => {
      setIsLoading(true)
      setError(null)

      try {
        const raw = await post<unknown>('/api/quotations', data)

        // Valida resposta da API com Zod — garante type safety end-to-end
        const parsed = QuotationResponseSchema.safeParse(raw)
        if (!parsed.success) {
          throw new Error('Resposta inválida do servidor')
        }

        setQuotation(parsed.data)
        return parsed.data
      } catch (err) {
        const message = axios.isAxiosError(err)
          ? (err.response?.data?.detail ?? 'Erro ao criar cotação')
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

  const reset = useCallback(() => {
    setQuotation(null)
    setError(null)
  }, [])

  return { quotation, isLoading, error, createQuotation, reset }
}
