import { z } from 'zod'

// --- Status enums ---

export const QUOTATION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const
export const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PRODUCTION',
  'SHIPPED',
  'DELIVERED',
] as const
export const PAYMENT_STATUSES = [
  'PENDING',
  'COMPLETED',
  'FAILED',
  'REFUNDED',
] as const
export const FREIGHT_STATUSES = ['QUOTED', 'IN_TRANSIT', 'DELIVERED'] as const
export const USER_ROLES = [
  'ADMIN',
  'MANAGER',
  'OPERATOR',
  'VIEWER',
  'CUSTOMER',
] as const

export type QuotationStatus = (typeof QUOTATION_STATUSES)[number]
export type AdminOrderStatus = (typeof ORDER_STATUSES)[number]
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]
export type FreightStatus = (typeof FREIGHT_STATUSES)[number]
export type UserRole = (typeof USER_ROLES)[number]

// --- Admin Quotation schemas ---

export const AdminQuotationSummarySchema = z.object({
  id: z.string().uuid(),
  customer_email: z.string().email(),
  product_id: z.string(),
  quantity: z.number(),
  total: z.number(),
  status: z.enum(QUOTATION_STATUSES),
  created_at: z.string().datetime(),
})

export const AdminQuotationDetailSchema = AdminQuotationSummarySchema.extend({
  unit_price: z.number(),
  subtotal: z.number(),
  freight_cost: z.number(),
  cep: z.string(),
  customer_phone: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
})

export const AdminQuotationListResponseSchema = z.object({
  items: z.array(AdminQuotationSummarySchema),
  total: z.number(),
  page: z.number(),
  page_size: z.number(),
  total_pages: z.number(),
})

export type AdminQuotationSummary = z.infer<typeof AdminQuotationSummarySchema>
export type AdminQuotationDetail = z.infer<typeof AdminQuotationDetailSchema>
export type AdminQuotationListResponse = z.infer<
  typeof AdminQuotationListResponseSchema
>

// --- Approve / Reject form schemas ---

export const ApproveQuotationSchema = z.object({
  notes: z.string().optional(),
})

export const RejectQuotationSchema = z.object({
  reason: z
    .string()
    .min(5, 'Motivo deve ter no mínimo 5 caracteres')
    .max(500, 'Motivo deve ter no máximo 500 caracteres'),
})

export type ApproveQuotationData = z.infer<typeof ApproveQuotationSchema>
export type RejectQuotationData = z.infer<typeof RejectQuotationSchema>

// --- Admin Order schemas ---

export const AdminOrderSummarySchema = z.object({
  id: z.string().uuid(),
  customer_email: z.string().email(),
  total: z.number(),
  status: z.enum(ORDER_STATUSES),
  payment_status: z.enum(PAYMENT_STATUSES),
  freight_status: z.enum(FREIGHT_STATUSES).nullable().optional(),
  created_at: z.string().datetime(),
})

export const AdminOrderDetailSchema = AdminOrderSummarySchema.extend({
  quotation_id: z.string().uuid(),
  product_id: z.string(),
  quantity: z.number(),
  payment: z
    .object({
      status: z.enum(PAYMENT_STATUSES),
      amount: z.number(),
      method: z.string().optional().nullable(),
      paid_at: z.string().datetime().optional().nullable(),
    })
    .nullable()
    .optional(),
  freight: z
    .object({
      status: z.enum(FREIGHT_STATUSES),
      carrier: z.string().optional().nullable(),
      tracking_code: z.string().optional().nullable(),
      estimated_delivery: z.string().optional().nullable(),
    })
    .nullable()
    .optional(),
})

export const AdminOrderListResponseSchema = z.object({
  items: z.array(AdminOrderSummarySchema),
  total: z.number(),
  page: z.number(),
  page_size: z.number(),
  total_pages: z.number(),
})

export type AdminOrderSummary = z.infer<typeof AdminOrderSummarySchema>
export type AdminOrderDetail = z.infer<typeof AdminOrderDetailSchema>
export type AdminOrderListResponse = z.infer<typeof AdminOrderListResponseSchema>

// --- Update order status form schema ---

export const UpdateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  notes: z.string().optional(),
})

export type UpdateOrderStatusData = z.infer<typeof UpdateOrderStatusSchema>

// --- Dashboard KPIs ---

export const DashboardKPIsSchema = z.object({
  total_quotations: z.number(),
  approved_quotations: z.number(),
  rejected_quotations: z.number(),
  pending_approvals: z.number(),
  total_revenue: z.number(),
  shipments_in_transit: z.number(),
  quotations_by_date: z.array(
    z.object({
      date: z.string(),
      count: z.number(),
    })
  ),
  quotations_by_status: z.array(
    z.object({
      status: z.enum(QUOTATION_STATUSES),
      count: z.number(),
    })
  ),
})

export type DashboardKPIs = z.infer<typeof DashboardKPIsSchema>

// --- Reports schemas ---

export const QuotationsReportFiltersSchema = z.object({
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  status: z.enum(QUOTATION_STATUSES).optional(),
})

export const QuotationsReportResponseSchema = z.object({
  total: z.number(),
  by_status: z.array(
    z.object({
      status: z.enum(QUOTATION_STATUSES),
      count: z.number(),
      total_value: z.number(),
    })
  ),
  average_value: z.number(),
  total_value: z.number(),
  start_date: z.string().optional().nullable(),
  end_date: z.string().optional().nullable(),
})

export type QuotationsReportFilters = z.infer<typeof QuotationsReportFiltersSchema>
export type QuotationsReportResponse = z.infer<typeof QuotationsReportResponseSchema>

// --- Admin Users schemas ---

export const AdminUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: z.enum(USER_ROLES),
  created_at: z.string().datetime(),
})

export const AdminUsersListResponseSchema = z.array(AdminUserSchema)

export type AdminUser = z.infer<typeof AdminUserSchema>

// --- Create admin user form schema ---

export const CreateAdminUserSchema = z
  .object({
    email: z.string().email('E-mail inválido'),
    password: z
      .string()
      .min(8, 'Senha deve ter no mínimo 8 caracteres')
      .regex(/[A-Z]/, 'Deve conter ao menos uma letra maiúscula')
      .regex(/[0-9]/, 'Deve conter ao menos um número'),
    confirm_password: z.string(),
    role: z.enum(USER_ROLES),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Senhas não conferem',
    path: ['confirm_password'],
  })

export type CreateAdminUserData = z.infer<typeof CreateAdminUserSchema>
