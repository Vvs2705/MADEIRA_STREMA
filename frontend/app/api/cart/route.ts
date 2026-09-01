/**
 * GET    /api/cart       — retorna carrinho com subtotal/tax/total
 * DELETE /api/cart       — limpa carrinho inteiro
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth, applyRateLimit } from '@/lib/middleware-helpers'
import { handleError } from '@/lib/api-error'
import { logAction } from '@/lib/logger'
import { extractClientIp } from '@/lib/security'

const TAX_RATE = 0 // MVP sem impostos calculados — placeholder

/**
 * Calcula totais a partir dos itens do carrinho.
 * Valores em centavos.
 */
function calcCartTotals(items: Array<{ priceSnapshot: number; quantity: number }>) {
  const subtotal = items.reduce(
    (sum, item) => sum + item.priceSnapshot * item.quantity,
    0,
  )
  const tax = Math.round(subtotal * TAX_RATE)
  const total = subtotal + tax

  return { subtotal, tax, total }
}

// ---------------------------------------------------------------------------
// GET /api/cart
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  try {
    await applyRateLimit(request, 'default')

    const { userId } = requireAuth(request)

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
                images: true,
                stock: true,
                isActive: true,
              },
            },
          },
          orderBy: { product: { name: 'asc' } },
        },
      },
    })

    // Carrinho pode não existir ainda — retornar vazio
    if (!cart) {
      return NextResponse.json({
        cart: {
          id: null,
          items: [],
          subtotal: 0,
          tax: 0,
          total: 0,
        },
      })
    }

    const { subtotal, tax, total } = calcCartTotals(cart.items)

    return NextResponse.json({
      cart: {
        id: cart.id,
        items: cart.items.map((item: any) => ({
          id: item.id,
          product: item.product,
          quantity: item.quantity,
          priceSnapshot: item.priceSnapshot,
          subtotal: item.priceSnapshot * item.quantity,
        })),
        subtotal,
        tax,
        total,
      },
    })
  } catch (error) {
    return handleError(error)
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/cart — limpar carrinho inteiro
// ---------------------------------------------------------------------------

export async function DELETE(request: NextRequest) {
  try {
    await applyRateLimit(request, 'default')

    const { userId } = requireAuth(request)

    const cart = await prisma.cart.findUnique({
      where: { userId },
      select: { id: true },
    })

    if (cart) {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id } })
    }

    const ip = extractClientIp(
      request.headers.get('x-forwarded-for'),
      request.headers.get('x-real-ip'),
    )

    await logAction({
      userId,
      action: 'CART_CLEAR',
      resourceType: 'Cart',
      resourceId: cart?.id ?? userId,
      ipAddress: ip,
    })

    return NextResponse.json({ message: 'Carrinho limpo com sucesso' })
  } catch (error) {
    return handleError(error)
  }
}
