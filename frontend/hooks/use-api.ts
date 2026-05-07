'use client'

import { useCallback, useState } from 'react'
import axios from 'axios'
import { get, post, put, del } from '@/lib/api-client'

interface UseApiState<T> {
  data: T | null
  isLoading: boolean
  error: string | null
}

interface UseApiReturn<T> extends UseApiState<T> {
  execute: (...args: unknown[]) => Promise<T>
  reset: () => void
}

/**
 * Hook genérico para chamadas de API com tratamento de estado.
 * Para casos específicos (quotation, pedidos), prefira hooks dedicados.
 */
export function useApi<T>(
  apiFn: (...args: unknown[]) => Promise<T>
): UseApiReturn<T> {
  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    isLoading: false,
    error: null,
  })

  const execute = useCallback(
    async (...args: unknown[]): Promise<T> => {
      setState((prev) => ({ ...prev, isLoading: true, error: null }))

      try {
        const result = await apiFn(...args)
        setState({ data: result, isLoading: false, error: null })
        return result
      } catch (err) {
        const message = axios.isAxiosError(err)
          ? (err.response?.data?.detail ?? 'Erro na requisição')
          : err instanceof Error
            ? err.message
            : 'Erro inesperado'

        setState((prev) => ({ ...prev, isLoading: false, error: message }))
        throw err
      }
    },
    [apiFn]
  )

  const reset = useCallback(() => {
    setState({ data: null, isLoading: false, error: null })
  }, [])

  return { ...state, execute, reset }
}

// Re-export dos helpers do api-client para conveniência
export { get, post, put, del }
