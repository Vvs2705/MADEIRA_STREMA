/* ============================================================
   Strema — Tipos de domínio
   ============================================================ */

export interface User {
  id: string
  email: string
  name: string
  picture?: string
  role: 'CUSTOMER' | 'ADMIN'
  createdAt: Date
}

export type ProductCategory = 'FABRICACAO' | 'LOCACAO' | 'VENDA'

export interface ProductSpecification {
  [key: string]: string | number
}

export interface Product {
  id: string
  name: string
  description: string
  category: ProductCategory
  sku?: string
  priceUnit?: number
  priceRent?: number
  stock: number
  images: string[]
  specifications?: ProductSpecification
  rating?: number
  reviewCount?: number
  featured?: boolean
  createdAt: Date
}

export interface CartItem {
  product: Product
  quantity: number
  /** Preço capturado no momento da adição — imune a alterações futuras */
  priceSnapshot: number
}

export type OrderStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'

export interface OrderItem {
  id: string
  product: Product
  quantity: number
  unitPrice: number
  subtotal: number
}

export interface Freight {
  rastreamento?: string
  transportadora?: string
  dataSaida?: Date
  dataEntrega?: Date
}

export interface Order {
  id: string
  orderNumber: string
  status: OrderStatus
  items: OrderItem[]
  subtotal: number
  tax: number
  shipping: number
  discount?: number
  total: number
  notes?: string
  shippingAddress?: {
    street: string
    number: string
    complement?: string
    zip: string
    city: string
    state: string
  }
  freight?: Freight
  stripePaymentId?: string
  createdAt: Date
  updatedAt: Date
  deliveredAt?: Date
}

export interface PaginationMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface PaginatedResult<T> {
  data: T[]
  meta: PaginationMeta
}

export interface ProductFilters {
  categories?: ProductCategory[]
  priceMin?: number
  priceMax?: number
  search?: string
  inStock?: boolean
}

export interface ApiError {
  message: string
  code?: string
  status?: number
}

export interface ToastOptions {
  title: string
  description?: string
  variant?: 'default' | 'success' | 'warning' | 'error' | 'info'
  duration?: number
}
