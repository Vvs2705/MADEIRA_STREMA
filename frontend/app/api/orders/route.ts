/**
 * POST /api/orders — criar pedido a partir do carrinho
 * GET  /api/orders — listar pedidos do usuário (paginado)
 */

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth, applyRateLimit } from '@/lib/middleware-helpers'
import { CreateOrderSchema } from '@/lib/validators'
import {
  handleError,
  ValidationApiError,
  NotFoundError,
} from '@/lib/api-error'
import { logAction } from '@/lib/logger'
import { generateOrderNumber, extractClientIp } from '@/lib/security'
import { createPaymentIntent } from '@/lib/stripe'

const OrderListQuerySchema = z.object({
  status: z
    .enum(['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
})

// ---------------------------------------------------------------------------
// POST /api/orders
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    await applyRateLimit(request, 'default')

    const { userId } = requireAuth(request)

    let body: unknown
    try {
      body = await request.json()
    } catch {
      throw new ValidationApiError('Body JSON inválido')
    }

    const parsed = CreateOrderSchema.safeParse(body)
    if (!parsed.success) {
      return handleError(parsed.error)
    }

    const { shippingAddress, notes } = parsed.data

    // Buscar carrinho com itens e produtos
    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                priceUnit: true,
                stock: true,
                isActive: true,
              },
            },
          },
        },
      },
    })

    if (!cart || cart.items.length === 0) {
      throw new ValidationApiError('Carrinho vazio')
    }

    // Validar estoque de todos os itens antes de criar pedido
    const stockErrors: string[] = []
    for (const item of cart.items) {
      if (!item.product.isActive) {
        stockErrors.push(`Produto '${item.product.name}' não está mais disponível`)
        continue
      }
      if (item.product.stock < item.quantity) {
        stockErrors.push(
          `Estoque insuficiente para '${item.product.name}'. Disponível: ${item.product.stock}`,
        )
      }
    }

    if (stockErrors.length > 0) {
      throw new ValidationApiError(stockErrors.join('; '))
    }

    // Calcular totais com preço atual (não snapshot do carrinho)
    const subtotal = cart.items.reduce(
      (sum: number, item: any) => sum + item.product.priceUnit * item.quantity,
      0,
    )
    const taxes = 0
    const discount = 0
    const total = subtotal + taxes - discount

    const orderNumber = generateOrderNumber()

    const ip = extractClientIp(
      request.headers.get('x-forwarded-for'),
      request.headers.get('x-real-ip'),
    )

    // Buscar email do usuário para recibo Stripe
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true },
    })

    // Criar PaymentIntent no Stripe ANTES de criar pedido no banco
    // (falha antes de comprometer o banco)
    const paymentIntent = await createPaymentIntent({
      amountCents: total,
      orderId: orderNumber, // usar orderNumber como referência
      userId,
      customerEmail: user?.email,
    })

    // Transação: criar pedido + itens + decrementar estoque + limpar carrinho
    const order = await prisma.$transaction(async (tx: any) => {
      // Criar pedido
      const createdOrder = await tx.order.create({
        data: {
          userId,
          orderNumber,
          status: 'PENDING',
          subtotal,
          discount,
          taxes,
          total,
          shippingAddress: shippingAddress as object,
          stripePaymentId: paymentIntent.paymentIntentId,
          notes: notes ?? null,
        },
      })

      // Criar itens (snapshots imutáveis)
      await tx.orderItem.createMany({
        data: cart.items.map((item: any) => ({
          orderId: createdOrder.id,
          productId: item.productId,
          name: item.product.name,
          sku: item.product.sku,
          priceUnit: item.product.priceUnit,
          quantity: item.quantity,
          subtotal: item.product.priceUnit * item.quantity,
        })),
      })

      // Decrementar estoque de cada produto
      for (const item of cart.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.quantity } },
        })
      }

      // Limpar carrinho
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } })

      return createdOrder
    })

    await logAction({
      userId,
      action: 'ORDER_CREATE',
      resourceType: 'Order',
      resourceId: order.id,
      details: {
        orderNumber,
        total,
        itemCount: cart.items.length,
      },
      ipAddress: ip,
    })

    return NextResponse.json(
      {
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          total: order.total,
          createdAt: order.createdAt,
        },
        stripePaymentIntentId: paymentIntent.paymentIntentId,
        stripeClientSecret: paymentIntent.clientSecret,
      },
      { status: 201 },
    )
  } catch (error) {
    return handleError(error)
  }
}

// ---------------------------------------------------------------------------
// GET /api/orders
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  try {
    await applyRateLimit(request, 'default')

    const { userId } = requireAuth(request)

    const { searchParams } = new URL(request.url)
    const parsed = OrderListQuerySchema.safeParse(
      Object.fromEntries(searchParams),
    )

    if (!parsed.success) {
      return handleError(parsed.error)
    }

    const { status, page, limit } = parsed.data
    const skip = (page - 1) * limit

    const where = {
      userId,
      ...(status ? { status } : {}),
    }

    const [orders, total] = await prisma.$transaction([
      prisma.order.findMany({
        where,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          subtotal: true,
          total: true,
          createdAt: true,
          deliveredAt: true,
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
