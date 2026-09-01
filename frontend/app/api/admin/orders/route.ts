/**
 * GET /api/admin/orders — listar todos os pedidos (ADMIN)
 *
 * Query: status?, clientName?, dateFrom?, dateTo?, page?
 */

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAdmin, applyRateLimit } from '@/lib/middleware-helpers'
import { handleError } from '@/lib/api-error'

const AdminOrdersQuerySchema = z.object({
  status: z
    .enum(['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'])
    .optional(),
  clientName: z.string().max(100).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export async function GET(request: NextRequest) {
  try {
    await applyRateLimit(request, 'admin')
    requireAdmin(request)

    const { searchParams } = new URL(request.url)
    const parsed = AdminOrdersQuerySchema.safeParse(
      Object.fromEntries(searchParams),
    )

    if (!parsed.success) {
      return handleError(parsed.error)
    }

    const { status, clientName, dateFrom, dateTo, page, limit } = parsed.data
    const skip = (page - 1) * limit

    const where = {
      ...(status ? { status } : {}),
      ...(clientName
        ? {
            user: {
              OR: [
                { name: { contains: clientName, mode: 'insensitive' as const } },
                { company: { contains: clientName, mode: 'insensitive' as const } },
              ],
            },
          }
        : {}),
      ...(dateFrom || dateTo
        ? {
            createdAt: {
              ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
              ...(dateTo ? { lte: new Date(dateTo) } : {}),
            },
          }
        : {}),
    }

    const [orders, total] = await prisma.$transaction([
      prisma.order.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              company: true,
            },
          },
          _count: { select: { items: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.order.count({ where }),
    ])

    return NextResponse.json({
      orders,
      total,
      page,
      pageSize: limit,
      totalPages: Math.ceil(total / limit),
    })
  } catch (error) {
    return handleError(error)
  }
}
