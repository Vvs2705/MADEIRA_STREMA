/**
 * GET /api/orders/[id] — detalhe do pedido (dono ou admin)
 * PUT /api/orders/[id] — atualizar status (ADMIN)
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth, requireAdmin, applyRateLimit } from '@/lib/middleware-helpers'
import { UpdateOrderStatusSchema } from '@/lib/validators'
import {
  handleError,
  NotFoundError,
  ForbiddenError,
  ValidationApiError,
} from '@/lib/api-error'
import { logAction } from '@/lib/logger'
import { extractClientIp } from '@/lib/security'

type Params = { params: { id: string } }

// ---------------------------------------------------------------------------
// GET /api/orders/[id]
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest, { params }: Params) {
  try {
    await applyRateLimit(request, 'default')

    const { userId, role } = requireAuth(request)

    const order = await prisma.order.findUnique({
      where: { id: params.id },
      include: {
        items: {
          select: {
            id: true,
            name: true,
            sku: true,
            priceUnit: true,
            quantity: true,
            subtotal: true,
            productId: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            company: true,
          },
        },
      },
    })

    if (!order) {
      throw new NotFoundError('Pedido não encontrado')
    }

    // Customer só pode ver seus próprios pedidos
    if (role !== 'ADMIN' && order.userId !== userId) {
      throw new ForbiddenError('Acesso negado')
    }

    // Audit trail para admin
    const auditTrail =
      role === 'ADMIN'
        ? await prisma.auditLog.findMany({
            where: {
              resourceType: 'Order',
              resourceId: order.id,
            },
            select: {
              id: true,
              action: true,
              details: true,
              timestamp: true,
              userId: true,
            },
            orderBy: { timestamp: 'asc' },
            take: 50,
          })
        : undefined

    return NextResponse.json({ order, auditTrail })
  } catch (error) {
    return handleError(error)
  }
}

// ---------------------------------------------------------------------------
// PUT /api/orders/[id] (ADMIN)
// ---------------------------------------------------------------------------

export async function PUT(request: NextRequest, { params }: Params) {
  try {
    await applyRateLimit(request, 'admin')

    const { userId } = requireAdmin(request)

    const order = await prisma.order.findUnique({
      where: { id: params.id },
      select: { id: true, status: true, orderNumber: true },
    })

    if (!order) {
      throw new NotFoundError('Pedido não encontrado')
    }

    let body: unknown
    try {
      body = await request.json()
    } catch {
      throw new ValidationApiError('Body JSON inválido')
    }

    const parsed = UpdateOrderStatusSchema.safeParse(body)
    if (!parsed.success) {
      return handleError(parsed.error)
    }

    const { status, notes } = parsed.data

    const updatedData: Record<string, unknown> = { status }

    // Registrar data de entrega quando confirmado
    if (status === 'DELIVERED') {
      updatedData.deliveredAt = new Date()
    }

    if (notes) {
      updatedData.notes = notes
    }

    const updated = await prisma.order.update({
      where: { id: params.id },
      data: updatedData,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        notes: true,
        updatedAt: true,
        deliveredAt: true,
      },
    })

    const ip = extractClientIp(
      request.headers.get('x-forwarded-for'),
      request.headers.get('x-real-ip'),
    )

    await logAction({
      userId,
      action: 'ORDER_STATUS_UPDATE',
      resourceType: 'Order',
      resourceId: params.id,
      details: {
        orderNumber: order.orderNumber,
        previousStatus: order.status,
        newStatus: status,
      },
      ipAddress: ip,
    })

    return NextResponse.json({ order: updated })
  } catch (error) {
    return handleError(error)
  }
}
