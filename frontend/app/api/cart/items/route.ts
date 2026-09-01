/**
 * POST /api/cart/items — adicionar/atualizar item no carrinho
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth, applyRateLimit } from '@/lib/middleware-helpers'
import { AddToCartSchema } from '@/lib/validators'
import { handleError, NotFoundError, ValidationApiError } from '@/lib/api-error'
import { logAction } from '@/lib/logger'
import { extractClientIp } from '@/lib/security'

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

    const parsed = AddToCartSchema.safeParse(body)
    if (!parsed.success) {
      return handleError(parsed.error)
    }

    const { productId, quantity } = parsed.data

    // Verificar produto ativo com estoque
    const product = await prisma.product.findUnique({
      where: { id: productId, isActive: true },
      select: { id: true, name: true, priceUnit: true, stock: true },
    })

    if (!product) {
      throw new NotFoundError('Produto não encontrado ou inativo')
    }

    if (product.stock < quantity) {
      const { ValidationApiError: ValErr } = await import('@/lib/api-error')
      throw new ValErr(
        `Estoque insuficiente. Disponível: ${product.stock}`,
      )
    }

    // Obter ou criar carrinho
    const cart = await prisma.cart.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: { id: true },
    })

    // Upsert do item — se já existe, atualiza quantidade e snapshot de preço
    const existingItem = await prisma.cartItem.findUnique({
      where: { cartId_productId: { cartId: cart.id, productId } },
    })

    let cartItem
    if (existingItem) {
      const newQuantity = existingItem.quantity + quantity

      if (product.stock < newQuantity) {
        const { ValidationApiError: ValErr } = await import('@/lib/api-error')
        throw new ValErr(
          `Estoque insuficiente. Disponível: ${product.stock}`,
        )
      }

      cartItem = await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: {
          quantity: newQuantity,
          priceSnapshot: product.priceUnit, // atualiza snapshot
        },
      })
    } else {
      cartItem = await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId,
          quantity,
          priceSnapshot: product.priceUnit,
        },
      })
    }

    const ip = extractClientIp(
      request.headers.get('x-forwarded-for'),
      request.headers.get('x-real-ip'),
    )

    await logAction({
      userId,
      action: existingItem ? 'CART_UPDATE_ITEM' : 'CART_ADD_ITEM',
      resourceType: 'Cart',
      resourceId: cart.id,
      details: { productId, quantity },
      ipAddress: ip,
    })

    // Retornar carrinho atualizado
    const updatedCart = await prisma.cart.findUnique({
      where: { id: cart.id },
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
        },
      },
    })

    const subtotal = updatedCart!.items.reduce(
      (sum: number, i: { priceSnapshot: number; quantity: number }) => sum + i.priceSnapshot * i.quantity,
      0,
    )

    return NextResponse.json(
      {
        cart: {
          id: updatedCart!.id,
          items: updatedCart!.items.map((i: any) => ({
            id: i.id,
            product: i.product,
            quantity: i.quantity,
            priceSnapshot: i.priceSnapshot,
            subtotal: i.priceSnapshot * i.quantity,
          })),
          subtotal,
          tax: 0,
          total: subtotal,
        },
      },
      { status: existingItem ? 200 : 201 },
    )
  } catch (error) {
    return handleError(error)
  }
}
