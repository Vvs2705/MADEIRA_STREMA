'use client'

import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { get } from '@/lib/api-client'
import {
  OrderDetailSchema,
  OrderListResponseSchema,
  type OrderDetail,
  type OrderSummary,
} from '@/lib/validators'

interface UseOrdersReturn {
  orders: OrderSummary[]
  isLoading: boolean
  error: string | null
  refetch: () => Promise<void>
}

export function useOrders(): UseOrdersReturn {
  const [orders, setOrders] = useState<OrderSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchOrders = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const raw = await get<unknown>('/api/orders')

      const parsed = OrderListResponseSchema.safeParse(raw)
      if (!parsed.success) {
        throw new Error('Resposta inválida do servidor')
      }

      setOrders(parsed.data)
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data?.detail ?? 'Erro ao buscar pedidos')
        : err instanceof Error
          ? err.message
          : 'Erro inesperado'

      setError(message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchOrders()
  }, [fetchOrders])

  return { orders, isLoading, error, refetch: fetchOrders }
}

// --- Hook para pedido individual ---

interface UseOrderDetailReturn {
  order: OrderDetail | null
  isLoading: boolean
  error: string | null
}

export function useOrderDetail(id: string): UseOrderDetailReturn {
  const [order, setOrder] = useState<OrderDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return

    let cancelled = false

    const fetchOrder = async () => {
      setIsLoading(true)
      setError(null)

      try {
        const raw = await get<unknown>(`/api/orders/${id}`)

        const parsed = OrderDetailSchema.safeParse(raw)
        if (!parsed.success) {
          throw new Error('Resposta inválida do servidor')
        }

        if (!cancelled) setOrder(parsed.data)
      } catch (err) {
        if (cancelled) return

        const message = axios.isAxiosError(err)
          ? err.response?.status === 404
            ? 'Pedido não encontrado'
            : (err.response?.data?.detail ?? 'Erro ao buscar pedido')
          : err instanceof Error
            ? err.message
            : 'Erro inesperado'

        setError(message)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void fetchOrder()

    return () => {
      cancelled = true
    }
  }, [id])

  return { order, isLoading, error }
}
