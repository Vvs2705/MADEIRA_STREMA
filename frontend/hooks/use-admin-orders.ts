'use client'

import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { get, post } from '@/lib/api-client'
import {
  AdminOrderDetailSchema,
  AdminOrderListResponseSchema,
  type AdminOrderDetail,
  type AdminOrderListResponse,
  type AdminOrderStatus,
  type AdminOrderSummary,
  type PaymentStatus,
  type UpdateOrderStatusData,
} from '@/lib/admin-validators'

interface OrderFilters {
  status?: AdminOrderStatus
  payment_status?: PaymentStatus
  page?: number
  page_size?: number
}

interface UseAdminOrdersReturn {
  data: AdminOrderListResponse | null
  orders: AdminOrderSummary[]
  isLoading: boolean
  error: string | null
  refetch: () => Promise<void>
}

export function useAdminOrders(
  filters: OrderFilters = {}
): UseAdminOrdersReturn {
  const [data, setData] = useState<AdminOrderListResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchOrders = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams()
      if (filters.status) params.set('status', filters.status)
      if (filters.payment_status)
        params.set('payment_status', filters.payment_status)
      if (filters.page) params.set('page', String(filters.page))
      if (filters.page_size) params.set('page_size', String(filters.page_size))

      const queryString = params.toString()
      const url = `/api/admin/orders${queryString ? `?${queryString}` : ''}`

      const raw = await get<unknown>(url)
      const parsed = AdminOrderListResponseSchema.safeParse(raw)

      if (!parsed.success) {
        throw new Error('Resposta inválida do servidor')
      }

      setData(parsed.data)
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
  }, [
    filters.status,
    filters.payment_status,
    filters.page,
    filters.page_size,
  ])

  useEffect(() => {
    void fetchOrders()
  }, [fetchOrders])

  return {
    data,
    orders: data?.items ?? [],
    isLoading,
    error,
    refetch: fetchOrders,
  }
}

// --- Order detail ---

interface UseAdminOrderDetailReturn {
  order: AdminOrderDetail | null
  isLoading: boolean
  error: string | null
  refetch: () => Promise<void>
}

export function useAdminOrderDetail(id: string): UseAdminOrderDetailReturn {
  const [order, setOrder] = useState<AdminOrderDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchOrder = useCallback(async () => {
    if (!id) return

    setIsLoading(true)
    setError(null)

    try {
      const raw = await get<unknown>(`/api/admin/orders/${id}`)
      const parsed = AdminOrderDetailSchema.safeParse(raw)

      if (!parsed.success) {
        throw new Error('Resposta inválida do servidor')
      }

      setOrder(parsed.data)
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.status === 404
          ? 'Pedido não encontrado'
          : (err.response?.data?.detail ?? 'Erro ao buscar pedido')
        : err instanceof Error
          ? err.message
          : 'Erro inesperado'

      setError(message)
    } finally {
      setIsLoading(false)
    }
  }, [id])

  useEffect(() => {
    void fetchOrder()
  }, [fetchOrder])

  return { order, isLoading, error, refetch: fetchOrder }
}

// --- Update order status ---

interface UseUpdateOrderStatusReturn {
  updateStatus: (id: string, data: UpdateOrderStatusData) => Promise<void>
  isLoading: boolean
  error: string | null
}

export function useUpdateOrderStatus(): UseUpdateOrderStatusReturn {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const updateStatus = useCallback(
    async (id: string, data: UpdateOrderStatusData) => {
      setIsLoading(true)
      setError(null)

      try {
        await post(`/api/admin/orders/${id}/status`, data)
      } catch (err) {
        const message = axios.isAxiosError(err)
          ? (err.response?.data?.detail ?? 'Erro ao atualizar status')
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

  return { updateStatus, isLoading, error }
}
