import { z } from 'zod'

// --- Primitivos reutilizáveis ---

export const CepSchema = z
  .string()
  .regex(/^\d{5}-?\d{3}$/, 'CEP inválido — use o formato 12345-678')

export const QuantitySchema = z
  .number({ invalid_type_error: 'Informe um número válido' })
  .int('Quantidade deve ser um número inteiro')
  .min(1, 'Quantidade mínima é 1')
  .max(100_000, 'Quantidade máxima é 100.000')

// --- Cotação ---

export const QuotationSchema = z.object({
  product_id: z.string().min(1, 'Produto obrigatório'),
  quantity: QuantitySchema,
  cep: CepSchema,
})

export type QuotationFormData = z.infer<typeof QuotationSchema>

// --- Resposta da API de cotação ---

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

// --- Auth ---

export const GoogleAuthCallbackSchema = z.object({
  credential: z.string().min(1),
})

export type GoogleAuthCallbackData = z.infer<typeof GoogleAuthCallbackSchema>

// --- Pedido ---

export const CreateOrderSchema = z.object({
  quotation_id: z.string().uuid('ID de cotação inválido'),
})

export type CreateOrderData = z.infer<typeof CreateOrderSchema>

// --- Order status ---

export const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PRODUCTION',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]

// --- Order list item (retorno de GET /api/orders) ---

export const OrderSummarySchema = z.object({
  id: z.string().uuid(),
  quotation_id: z.string().uuid(),
  status: z.enum(ORDER_STATUSES),
  total: z.number(),
  data_pedido: z.string().datetime(),
})

export type OrderSummary = z.infer<typeof OrderSummarySchema>

export const OrderListResponseSchema = z.array(OrderSummarySchema)

// --- Order detail (retorno de GET /api/orders/:id) ---

export const OrderDetailSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(ORDER_STATUSES),
  total: z.number(),
  quotation: z.object({
    product_id: z.string(),
    quantity: z.number(),
    cep: z.string(),
  }),
  payment: z
    .object({
      status: z.string(),
      metodo: z.string(),
    })
    .nullable()
    .optional(),
  freight: z
    .object({
      status: z.string(),
      rastreamento: z.string().optional(),
    })
    .nullable()
    .optional(),
})

export type OrderDetail = z.infer<typeof OrderDetailSchema>
