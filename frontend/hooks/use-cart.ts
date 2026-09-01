'use client'

import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { del, get } from '@/lib/api-client'

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export interface CartProduct {
  id: string
  name: string
  sku: string
  images: string[]
  stock: number
  isActive: boolean
}

export interface CartItem {
  id: string
  product: CartProduct
  quantity: number
  priceSnapshot: number
  subtotal: number
}

export interface Cart {
  id: string | null
  items: CartItem[]
  subtotal: number
  tax: number
  total: number
}

interface CartResponse {
  cart: Cart
}

// ---------------------------------------------------------------------------
// Hook: carrinho
// ---------------------------------------------------------------------------

interface UseCartReturn {
  cart: Cart | null
  isLoading: boolean
  error: string | null
  refetch: () => Promise<void>
  removeItem: (itemId: string) => Promise<void>
  isRemoving: string | null
}

export function useCart(): UseCartReturn {
  const [cart, setCart] = useState<Cart | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isRemoving, setIsRemoving] = useState<string | null>(null)

  const fetchCart = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const data = await get<CartResponse>('/api/cart')
      setCart(data.cart)
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data?.error ?? 'Erro ao carregar carrinho')
        : err instanceof Error
          ? err.message
          : 'Erro inesperado'

      setError(message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const removeItem = useCallback(async (itemId: string) => {
    setIsRemoving(itemId)

    try {
      await del(`/api/cart/items/${itemId}`)
      // Atualiza localmente sem refetch para melhor UX
      setCart((prev) => {
        if (!prev) return prev
        const updatedItems = prev.items.filter((i) => i.id !== itemId)
        const subtotal = updatedItems.reduce((sum, i) => sum + i.subtotal, 0)
        return { ...prev, items: updatedItems, subtotal, total: subtotal + prev.tax }
      })
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data?.error ?? 'Erro ao remover item')
        : 'Erro ao remover item'

      throw new Error(message)
    } finally {
      setIsRemoving(null)
    }
  }, [])

  useEffect(() => {
    void fetchCart()
  }, [fetchCart])

  return { cart, isLoading, error, refetch: fetchCart, removeItem, isRemoving }
}
