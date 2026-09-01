/**
 * GET  /api/products — lista paginada (público, com cache)
 * POST /api/products — criar produto (ADMIN)
 */

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAdmin } from '@/lib/middleware-helpers'
import { applyRateLimit } from '@/lib/middleware-helpers'
import { CreateProductSchema } from '@/lib/validators'
import { handleError, ValidationApiError } from '@/lib/api-error'
import { logAction } from '@/lib/logger'
import { extractClientIp } from '@/lib/security'

// ---------------------------------------------------------------------------
// Query params para listagem
// ---------------------------------------------------------------------------

const ProductListQuerySchema = z.object({
  category: z.enum(['FABRICACAO', 'LOCACAO', 'VENDA']).optional(),
  priceMin: z.coerce.number().int().min(0).optional(),
  priceMax: z.coerce.number().int().min(0).optional(),
  search: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

// ---------------------------------------------------------------------------
// GET /api/products
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  try {
    await applyRateLimit(request, 'default')

    const { searchParams } = new URL(request.url)
    const parsed = ProductListQuerySchema.safeParse(
      Object.fromEntries(searchParams),
    )

    if (!parsed.success) {
      return handleError(parsed.error)
    }

    const { category, priceMin, priceMax, search, page, limit } = parsed.data
    const skip = (page - 1) * limit

    const where = {
      isActive: true,
      ...(category ? { category } : {}),
      ...(priceMin !== undefined || priceMax !== undefined
        ? {
            priceUnit: {
              ...(priceMin !== undefined ? { gte: priceMin } : {}),
              ...(priceMax !== undefined ? { lte: priceMax } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' as const } },
              { description: { contains: search, mode: 'insensitive' as const } },
              { sku: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    }

    // Evitar N+1: uma query para dados, uma para count
    const [products, total] = await prisma.$transaction([
      prisma.product.findMany({
        where,
        select: {
          id: true,
          name: true,
          description: true,
          sku: true,
          category: true,
          priceUnit: true,
          priceRent: true,
          stock: true,
          images: true,
          specifications: true,
          isActive: true,
          categoryRef: {
            select: { id: true, name: true, slug: true },
          },
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.product.count({ where }),
    ])

    const response = NextResponse.json({
      products,
      total,
      page,
      pageSize: limit,
      totalPages: Math.ceil(total / limit),
    })

    // Cache de 60s no edge (Vercel) para listagem pública
    response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120')

    return response
  } catch (error) {
    return handleError(error)
  }
}

// ---------------------------------------------------------------------------
// POST /api/products (ADMIN)
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    await applyRateLimit(request, 'admin')

    const { userId } = requireAdmin(request)

    let body: unknown
    try {
      body = await request.json()
    } catch {
      throw new ValidationApiError('Body JSON inválido')
    }

    const parsed = CreateProductSchema.safeParse(body)
    if (!parsed.success) {
      return handleError(parsed.error)
    }

    const data = parsed.data

    // Verificar SKU duplicado
    const existing = await prisma.product.findUnique({
      where: { sku: data.sku },
      select: { id: true },
    })

    if (existing) {
      return handleError(
        new (await import('@/lib/api-error')).ConflictError(
          `SKU '${data.sku}' já existe`,
        ),
      )
    }

    const product = await prisma.product.create({
      data: {
        name: data.name,
        description: data.description ?? null,
        sku: data.sku,
        category: data.category,
        categoryId: data.categoryId ?? null,
        priceUnit: data.priceUnit,
        priceRent: data.priceRent ?? null,
        stock: data.stock,
        images: data.images,
        specifications: (data.specifications ?? null) as any,
        isActive: data.isActive,
      },
    })

    const ip = extractClientIp(
      request.headers.get('x-forwarded-for'),
      request.headers.get('x-real-ip'),
    )

    await logAction({
      userId,
      action: 'PRODUCT_CREATE',
      resourceType: 'Product',
      resourceId: product.id,
      details: { sku: product.sku, category: product.category },
      ipAddress: ip,
    })

    return NextResponse.json({ product }, { status: 201 })
  } catch (error) {
    return handleError(error)
  }
}
