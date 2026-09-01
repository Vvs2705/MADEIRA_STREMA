/**
 * DELETE /api/cart/items/[itemId] — remove item do carrinho
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth, applyRateLimit } from '@/lib/middleware-helpers'
import { handleError, NotFoundError, ForbiddenError } from '@/lib/api-error'
import { logAction } from '@/lib/logger'
import { extractClientIp } from '@/lib/security'

type Params = { params: { itemId: string } }

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    await applyRateLimit(request, 'default')

    const { userId } = requireAuth(request)

    // Verificar que o item pertence ao carrinho do usuário
    const item = await prisma.cartItem.findUnique({
      where: { id: params.itemId },
      include: { cart: { select: { userId: true, id: true } } },
    })

    if (!item) {
      throw new NotFoundError('Item não encontrado')
    }

    if (item.cart.userId !== userId) {
      throw new ForbiddenError('Acesso negado')
    }

    await prisma.cartItem.delete({ where: { id: params.itemId } })

    const ip = extractClientIp(
      request.headers.get('x-forwarded-for'),
      request.headers.get('x-real-ip'),
    )

    await logAction({
      userId,
      action: 'CART_REMOVE_ITEM',
      resourceType: 'Cart',
      resourceId: item.cart.id,
      details: { itemId: params.itemId, productId: item.productId },
      ipAddress: ip,
    })

    return NextResponse.json({ message: 'Item removido do carrinho' })
  } catch (error) {
    return handleError(error)
  }
}
