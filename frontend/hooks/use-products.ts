'use client'

import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { get, post } from '@/lib/api-client'

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type ProductCategory = 'FABRICACAO' | 'LOCACAO' | 'VENDA'

export interface ProductSummary {
  id: string
  name: string
  description: string | null
  sku: string
  category: ProductCategory
  priceUnit: number
  priceRent: number | null
  stock: number
  images: string[]
  isActive: boolean
  categoryRef: { id: string; name: string; slug: string } | null
  createdAt: string
}

export interface ProductDetail extends ProductSummary {
  specifications: Record<string, unknown> | null
}

export interface ProductListResponse {
  products: ProductSummary[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface ProductFilters {
  search?: string
  category?: ProductCategory
  priceMin?: number
  priceMax?: number
  page?: number
  limit?: number
}

// ---------------------------------------------------------------------------
// Hook: listagem de produtos
// ---------------------------------------------------------------------------

interface UseProductsReturn {
  products: ProductSummary[]
  total: number
  totalPages: number
  currentPage: number
  isLoading: boolean
  error: string | null
  refetch: () => void
  setFilters: (filters: ProductFilters) => void
  filters: ProductFilters
}

export function useProducts(initialFilters: ProductFilters = {}): UseProductsReturn {
  const [filters, setFiltersState] = useState<ProductFilters>({
    page: 1,
    limit: 12,
    ...initialFilters,
  })
  const [products, setProducts] = useState<ProductSummary[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [trigger, setTrigger] = useState(0)

  const fetchProducts = useCallback(async (currentFilters: ProductFilters) => {
    setIsLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams()
      if (currentFilters.search) params.set('search', currentFilters.search)
      if (currentFilters.category) params.set('category', currentFilters.category)
      if (currentFilters.priceMin !== undefined) params.set('priceMin', String(currentFilters.priceMin))
      if (currentFilters.priceMax !== undefined) params.set('priceMax', String(currentFilters.priceMax))
      if (currentFilters.page) params.set('page', String(currentFilters.page))
      if (currentFilters.limit) params.set('limit', String(currentFilters.limit))

      const data = await get<ProductListResponse>(`/api/products?${params.toString()}`)

      setProducts(data.products)
      setTotal(data.total)
      setTotalPages(data.totalPages)
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data?.error ?? 'Erro ao buscar produtos')
        : err instanceof Error
          ? err.message
          : 'Erro inesperado'

      setError(message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchProducts(filters)
  }, [filters, trigger, fetchProducts])

  const setFilters = useCallback((newFilters: ProductFilters) => {
    setFiltersState((prev) => ({ ...prev, ...newFilters }))
  }, [])

  const refetch = useCallback(() => {
    setTrigger((t) => t + 1)
  }, [])

  return {
    products,
    total,
    totalPages,
    currentPage: filters.page ?? 1,
    isLoading,
    error,
    refetch,
    setFilters,
    filters,
  }
}

// ---------------------------------------------------------------------------
// Hook: detalhe do produto
// ---------------------------------------------------------------------------

interface UseProductDetailReturn {
  product: ProductDetail | null
  isLoading: boolean
  error: string | null
}

export function useProductDetail(id: string): UseProductDetailReturn {
  const [product, setProduct] = useState<ProductDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return

    let cancelled = false

    const fetch = async () => {
      setIsLoading(true)
      setError(null)

      try {
        const data = await get<{ product: ProductDetail }>(`/api/products/${id}`)
        if (!cancelled) setProduct(data.product)
      } catch (err) {
        if (cancelled) return

        const message = axios.isAxiosError(err)
          ? err.response?.status === 404
            ? 'Produto não encontrado'
            : (err.response?.data?.error ?? 'Erro ao buscar produto')
          : err instanceof Error
            ? err.message
            : 'Erro inesperado'

        setError(message)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void fetch()
    return () => { cancelled = true }
  }, [id])

  return { product, isLoading, error }
}

// ---------------------------------------------------------------------------
// Hook: adicionar ao carrinho
// ---------------------------------------------------------------------------

interface AddToCartResponse {
  cart: {
    id: string
    items: unknown[]
    subtotal: number
    tax: number
    total: number
  }
}

interface UseAddToCartReturn {
  addToCart: (productId: string, quantity: number) => Promise<void>
  isLoading: boolean
  error: string | null
}

export function useAddToCart(): UseAddToCartReturn {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const addToCart = useCallback(async (productId: string, quantity: number) => {
    setIsLoading(true)
    setError(null)

    try {
      await post<AddToCartResponse>('/api/cart/items', { productId, quantity })
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data?.error ?? 'Erro ao adicionar ao carrinho')
        : err instanceof Error
          ? err.message
          : 'Erro inesperado'

      setError(message)
      throw new Error(message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  return { addToCart, isLoading, error }
}
