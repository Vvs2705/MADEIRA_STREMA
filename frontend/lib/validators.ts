/**
 * Zod Schemas — Validação de inputs Strema
 *
 * Cobre TODAS as entradas de API e formulários.
 * Reutilizado tanto no frontend (forms) quanto nas route handlers (server-side).
 */

import { z } from 'zod'

// ---------------------------------------------------------------------------
// Primitivos reutilizáveis
// ---------------------------------------------------------------------------

export const CepSchema = z
  .string()
  .regex(/^\d{5}-?\d{3}$/, 'CEP inválido — use o formato 12345-678')

export const CnpjSchema = z
  .string()
  .regex(/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$|^\d{14}$/, 'CNPJ inválido')
  .optional()

export const PhoneSchema = z
  .string()
  .regex(/^(\+55\s?)?(\(?\d{2}\)?[\s-]?)(\d{4,5}[\s-]?\d{4})$/, 'Telefone inválido')
  .optional()

export const QuantitySchema = z
  .number({ invalid_type_error: 'Informe um número válido' })
  .int('Quantidade deve ser um número inteiro')
  .min(1, 'Quantidade mínima é 1')
  .max(100_000, 'Quantidade máxima é 100.000')

// Preço em centavos (integer — evita imprecisão de float)
export const PriceSchema = z
  .number({ invalid_type_error: 'Preço inválido' })
  .int('Preço deve ser em centavos (inteiro)')
  .min(0, 'Preço não pode ser negativo')

export const PasswordSchema = z
  .string()
  .min(8, 'Senha deve ter no mínimo 8 caracteres')
  .regex(/[A-Z]/, 'Senha deve conter ao menos uma letra maiúscula')
  .regex(/[0-9]/, 'Senha deve conter ao menos um número')
  .regex(/[^A-Za-z0-9]/, 'Senha deve conter ao menos um caractere especial')

// ---------------------------------------------------------------------------
// User Registration
// ---------------------------------------------------------------------------

export const RegisterSchema = z
  .object({
    name: z
      .string()
      .min(2, 'Nome deve ter no mínimo 2 caracteres')
      .max(100, 'Nome muito longo')
      .regex(/^[a-zA-ZÀ-ÿ\s]+$/, 'Nome deve conter apenas letras'),

    email: z.string().email('Email inválido').toLowerCase().trim(),

    password: PasswordSchema,

    confirmPassword: z.string(),

    company: z
      .string()
      .min(2, 'Nome da empresa deve ter no mínimo 2 caracteres')
      .max(200, 'Nome da empresa muito longo')
      .optional(),

    cnpj: CnpjSchema,
    phone: PhoneSchema,
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Senhas não coincidem',
    path: ['confirmPassword'],
  })

export type RegisterInput = z.infer<typeof RegisterSchema>

// ---------------------------------------------------------------------------
// User Login
// ---------------------------------------------------------------------------

export const LoginSchema = z.object({
  email: z.string().email('Email inválido').toLowerCase().trim(),
  password: z.string().min(1, 'Senha obrigatória'),
})

export type LoginInput = z.infer<typeof LoginSchema>

// ---------------------------------------------------------------------------
// Update Profile
// ---------------------------------------------------------------------------

export const UpdateProfileSchema = z.object({
  name: z
    .string()
    .min(2, 'Nome deve ter no mínimo 2 caracteres')
    .max(100, 'Nome muito longo')
    .optional(),
  company: z.string().max(200).optional(),
  phone: PhoneSchema,
  cnpj: CnpjSchema,
  address: z
    .object({
      street: z.string().min(3).max(200),
      number: z.string().min(1).max(20),
      zip: CepSchema,
      city: z.string().min(2).max(100),
      state: z.string().length(2, 'Use a sigla do estado (ex: SP)'),
    })
    .optional(),
})

export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>

// ---------------------------------------------------------------------------
// Shipping Address (checkout)
// ---------------------------------------------------------------------------

export const ShippingAddressSchema = z.object({
  street: z.string().min(3, 'Rua obrigatória').max(200),
  number: z.string().min(1, 'Número obrigatório').max(20),
  complement: z.string().max(100).optional(),
  zip: CepSchema,
  city: z.string().min(2, 'Cidade obrigatória').max(100),
  state: z.string().length(2, 'Use a sigla do estado (ex: SP)'),
})

export type ShippingAddressInput = z.infer<typeof ShippingAddressSchema>

// ---------------------------------------------------------------------------
// Product — Create/Update (Admin)
// ---------------------------------------------------------------------------

export const CreateProductSchema = z.object({
  name: z
    .string()
    .min(3, 'Nome deve ter no mínimo 3 caracteres')
    .max(200, 'Nome muito longo'),
  description: z.string().max(5000).optional(),
  sku: z
    .string()
    .min(3, 'SKU deve ter no mínimo 3 caracteres')
    .max(50, 'SKU muito longo')
    .regex(/^[A-Z0-9\-_]+$/i, 'SKU deve conter apenas letras, números, - e _'),
  category: z.enum(['FABRICACAO', 'LOCACAO', 'VENDA'], {
    errorMap: () => ({ message: 'Categoria inválida' }),
  }),
  categoryId: z.string().cuid('ID de categoria inválido').optional(),
  priceUnit: PriceSchema.min(1, 'Preço unitário obrigatório'),
  priceRent: PriceSchema.optional(),
  stock: z.number().int().min(0, 'Estoque não pode ser negativo'),
  images: z.array(z.string().url('URL de imagem inválida')).max(10, 'Máximo de 10 imagens'),
  specifications: z.record(z.unknown()).optional(),
  isActive: z.boolean().default(true),
})

export type CreateProductInput = z.infer<typeof CreateProductSchema>

export const UpdateProductSchema = CreateProductSchema.partial()
export type UpdateProductInput = z.infer<typeof UpdateProductSchema>

// ---------------------------------------------------------------------------
// Category — Create/Update (Admin)
// ---------------------------------------------------------------------------

export const CreateCategorySchema = z.object({
  name: z.string().min(2).max(100),
  slug: z
    .string()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9\-]+$/, 'Slug deve conter apenas letras minúsculas, números e -'),
  description: z.string().max(500).optional(),
  image: z.string().url('URL inválida').optional(),
})

export type CreateCategoryInput = z.infer<typeof CreateCategorySchema>

// ---------------------------------------------------------------------------
// Cart
// ---------------------------------------------------------------------------

export const AddToCartSchema = z.object({
  productId: z.string().cuid('ID de produto inválido'),
  quantity: QuantitySchema,
})

export type AddToCartInput = z.infer<typeof AddToCartSchema>

export const UpdateCartItemSchema = z.object({
  quantity: QuantitySchema,
})

export type UpdateCartItemInput = z.infer<typeof UpdateCartItemSchema>

// ---------------------------------------------------------------------------
// Order — Create
// ---------------------------------------------------------------------------

export const CreateOrderSchema = z.object({
  shippingAddress: ShippingAddressSchema,
  notes: z.string().max(1000, 'Observações muito longas').optional(),
})

export type CreateOrderInput = z.infer<typeof CreateOrderSchema>

// ---------------------------------------------------------------------------
// Update Order Status (Admin)
// ---------------------------------------------------------------------------

export const UpdateOrderStatusSchema = z.object({
  status: z.enum(['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'], {
    errorMap: () => ({ message: 'Status inválido' }),
  }),
  notes: z.string().max(1000).optional(),
})

export type UpdateOrderStatusInput = z.infer<typeof UpdateOrderStatusSchema>

// ---------------------------------------------------------------------------
// Cotação (compatibilidade com sistema legado)
// ---------------------------------------------------------------------------

export const QuotationSchema = z.object({
  product_id: z.string().min(1, 'Produto obrigatório'),
  quantity: QuantitySchema,
  cep: CepSchema,
})

export type QuotationFormData = z.infer<typeof QuotationSchema>

export const QuotationResponseSchema = z.object({
  id: z.string().uuid(),
  product_id: z.string(),
  quantity: z.number(),
  cep: z.string(),
  unit_price: z.number(),
  subtotal: z.number(),
  freight_cost: z.number(),
  total: z.number(),
  estimated_days: z.number(),
  valid_until: z.string().datetime(),
  created_at: z.string().datetime(),
})

export type QuotationResponse = z.infer<typeof QuotationResponseSchema>

// Auth Google OAuth
export const GoogleAuthCallbackSchema = z.object({
  credential: z.string().min(1),
})

export type GoogleAuthCallbackData = z.infer<typeof GoogleAuthCallbackSchema>

// ---------------------------------------------------------------------------
// Pagination (para listagens)
// ---------------------------------------------------------------------------

export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(100).optional(),
  sortBy: z.string().max(50).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

export type PaginationInput = z.infer<typeof PaginationSchema>

// ---------------------------------------------------------------------------
// Order status enum
// ---------------------------------------------------------------------------

export const ORDER_STATUSES = [
  'PENDING',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]

// Order list item
export const OrderSummarySchema = z.object({
  id: z.string().cuid(),
  orderNumber: z.string(),
  status: z.enum(ORDER_STATUSES),
  total: z.number(),
  createdAt: z.string().datetime(),
})

export type OrderSummary = z.infer<typeof OrderSummarySchema>

export const OrderListResponseSchema = z.array(OrderSummarySchema)

// Order detail
export const OrderDetailSchema = z.object({
  id: z.string().cuid(),
  orderNumber: z.string(),
  status: z.enum(ORDER_STATUSES),
  subtotal: z.number(),
  discount: z.number(),
  taxes: z.number(),
  total: z.number(),
  shippingAddress: ShippingAddressSchema,
  quotation: z.object({
    product_id: z.string(),
    quantity: z.number(),
    cep: z.string(),
    unit_price: z.number().optional(),
    subtotal: z.number().optional(),
    freight_cost: z.number().optional(),
    estimated_days: z.number().optional(),
  }),
  freight: z
    .object({
      status: z.string().optional(),
      rastreamento: z.string().optional(),
      transportadora: z.string().optional(),
      dataSaida: z.string().datetime().optional(),
      dataEntrega: z.string().datetime().optional(),
    })
    .optional(),
  payment: z
    .object({
      status: z.string(),
      metodo: z.string(),
    })
    .optional(),
  notes: z.string().nullable().optional(),
  createdAt: z.string().datetime(),
  deliveredAt: z.string().datetime().nullable().optional(),
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      sku: z.string(),
      priceUnit: z.number(),
      quantity: z.number(),
      subtotal: z.number(),
    }),
  ),
})

export type OrderDetail = z.infer<typeof OrderDetailSchema>
