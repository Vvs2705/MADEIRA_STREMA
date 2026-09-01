/**
 * API Route: POST /api/products/seed
 * Purpose: Seed database with test products for development
 * Security: Only available in development mode
 */

import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { SEED_PRODUCTS } from '@/lib/seed-products'

export async function POST(request: NextRequest) {
  // Only allow in development
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Seeding not allowed in production' }, { status: 403 })
  }

  try {
    let products: any[] = []

    try {
      const body = await request.json()
      if (body.products && Array.isArray(body.products)) {
        products = body.products
      }
    } catch {
      // If request body is empty or invalid JSON, use default seed products
      products = SEED_PRODUCTS
    }

    // If no products provided, use defaults
    if (!Array.isArray(products) || products.length === 0) {
      products = SEED_PRODUCTS
    }

    // Insert products into database
    const created = await Promise.all(
      products.map((p: any) =>
        prisma.product.create({
          data: {
            name: p.name,
            sku: p.sku,
            description: p.description || null,
            category: p.category,
            priceUnit: p.priceUnit,
            priceRent: p.priceRent || null,
            stock: p.stock,
            images: p.images || [],
          },
        })
      )
    )

    return NextResponse.json({
      success: true,
      message: `Created ${created.length} products`,
      products: created,
    })
  } catch (error) {
    console.error('Seed error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Seed failed' },
      { status: 500 }
    )
  }
}
