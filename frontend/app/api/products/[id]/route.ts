/**
 * GET    /api/products/[id] — detalhe do produto (público)
 * PUT    /api/products/[id] — atualizar (ADMIN)
 * DELETE /api/products/[id] — soft delete (ADMIN)
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAdmin, applyRateLimit } from '@/lib/middleware-helpers'
import { UpdateProductSchema } from '@/lib/validators'
import { handleError, NotFoundError, ValidationApiError } from '@/lib/api-error'
import { logAction } from '@/lib/logger'
import { extractClientIp } from '@/lib/security'

type Params = { params: { id: string } }

// ---------------------------------------------------------------------------
// GET /api/products/[id]
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest, { params }: Params) {
  try {
    await applyRateLimit(request, 'default')

    const product = await prisma.product.findUnique({
      where: { id: params.id, isActive: true },
      include: {
        categoryRef: {
          select: { id: true, name: true, slug: true },
        },
      },
    })

    if (!product) {
      throw new NotFoundError('Produto não encontrado')
    }

    const response = NextResponse.json({ product })
    response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600')

    return response
  } catch (error) {
    return handleError(error)
  }
}

// ---------------------------------------------------------------------------
// PUT /api/products/[id] (ADMIN)
// ---------------------------------------------------------------------------

export async function PUT(request: NextRequest, { params }: Params) {
  try {
    await applyRateLimit(request, 'admin')

    const { userId } = requireAdmin(request)

    // Verificar existência
    const existing = await prisma.product.findUnique({
      where: { id: params.id },
      select: { id: true, sku: true },
    })

    if (!existing) {
      throw new NotFoundError('Produto não encontrado')
    }

    let body: unknown
    try {
      body = await request.json()
    } catch {
      throw new ValidationApiError('Body JSON inválido')
    }

    const parsed = UpdateProductSchema.safeParse(body)
    if (!parsed.success) {
      return handleError(parsed.error)
    }

    const data = parsed.data

    // Se SKU mudou, verificar conflito
    if (data.sku && data.sku !== existing.sku) {
      const skuConflict = await prisma.product.findUnique({
        where: { sku: data.sku },
        select: { id: true },
      })
      if (skuConflict) {
        const { ConflictError } = await import('@/lib/api-error')
        throw new ConflictError(`SKU '${data.sku}' já existe`)
      }
    }

    // Build update data object with only defined fields
    const updateData: Record<string, any> = {}
    if (data.name !== undefined) updateData.name = data.name
    if (data.description !== undefined) updateData.description = data.description
    if (data.sku !== undefined) updateData.sku = data.sku
    if (data.category !== undefined) updateData.category = data.category
    if (data.categoryId !== undefined) updateData.categoryId = data.categoryId
    if (data.priceUnit !== undefined) updateData.priceUnit = data.priceUnit
    if (data.priceRent !== undefined) updateData.priceRent = data.priceRent
    if (data.stock !== undefined) updateData.stock = data.stock
    if (data.images !== undefined) updateData.images = data.images
    if (data.specifications !== undefined) updateData.specifications = data.specifications
    if (data.isActive !== undefined) updateData.isActive = data.isActive

    const product = await prisma.product.update({
      where: { id: params.id },
      data: updateData,
    })

    const ip = extractClientIp(
      request.headers.get('x-forwarded-for'),
      request.headers.get('x-real-ip'),
    )

    await logAction({
      userId,
      action: 'PRODUCT_UPDATE',
      resourceType: 'Product',
      resourceId: product.id,
      details: { updatedFields: Object.keys(data) },
      ipAddress: ip,
    })

    return NextResponse.json({ product })
  } catch (error) {
    return handleError(error)
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/products/[id] — soft delete (ADMIN)
// ---------------------------------------------------------------------------

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    await applyRateLimit(request, 'admin')

    const { userId } = requireAdmin(request)

    const existing = await prisma.product.findUnique({
      where: { id: params.id },
      select: { id: true, name: true, sku: true },
    })

    if (!existing) {
      throw new NotFoundError('Produto não encontrado')
    }

    // Soft delete — preservar histórico de pedidos
    await prisma.product.update({
      where: { id: params.id },
      data: { isActive: false },
    })

    const ip = extractClientIp(
      request.headers.get('x-forwarded-for'),
      request.headers.get('x-real-ip'),
    )

    await logAction({
      userId,
      action: 'PRODUCT_DELETE',
      resourceType: 'Product',
      resourceId: params.id,
      details: { sku: existing.sku, name: existing.name },
      ipAddress: ip,
    })

    return NextResponse.json({ message: 'Produto desativado com sucesso' })
  } catch (error) {
    return handleError(error)
  }
}
