/**
 * POST /api/cart/validate
 *
 * Verifica disponibilidade de estoque de todos os itens do carrinho.
 * Retorna: { valid: boolean, errors: StockError[] }
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth, applyRateLimit } from '@/lib/middleware-helpers'
import { handleError } from '@/lib/api-error'

interface StockError {
  cartItemId: string
  productId: string
  productName: string
  requested: number
  available: number
}

export async function POST(request: NextRequest) {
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
                stock: true,
                isActive: true,
              },
            },
          },
        },
      },
    })

    if (!cart || cart.items.length === 0) {
      return NextResponse.json({ valid: true, errors: [] })
    }

    const errors: StockError[] = []

    for (const item of cart.items) {
      // Produto inativo
      if (!item.product.isActive) {
        errors.push({
          cartItemId: item.id,
          productId: item.productId,
          productName: item.product.name,
          requested: item.quantity,
          available: 0,
        })
        continue
      }

      // Estoque insuficiente
      if (item.product.stock < item.quantity) {
        errors.push({
          cartItemId: item.id,
          productId: item.productId,
          productName: item.product.name,
          requested: item.quantity,
          available: item.product.stock,
        })
      }
    }

    return NextResponse.json({
      valid: errors.length === 0,
      errors,
    })
  } catch (error) {
    return handleError(error)
  }
}
