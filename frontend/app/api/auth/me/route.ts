/**
 * GET /api/auth/me
 *
 * Retorna os dados do usuário autenticado.
 * Protegido por JWT (requireAuth).
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/middleware-helpers'
import { handleError, NotFoundError } from '@/lib/api-error'
import { applyRateLimit } from '@/lib/middleware-helpers'

export async function GET(request: NextRequest) {
  try {
    await applyRateLimit(request, 'default')

    const { userId } = requireAuth(request)

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        company: true,
        phone: true,
        cnpj: true,
        role: true,
        addressStreet: true,
        addressNumber: true,
        addressZip: true,
        addressCity: true,
        addressState: true,
        createdAt: true,
      },
    })

    if (!user) {
      throw new NotFoundError('Usuário não encontrado')
    }

    return NextResponse.json({ user })
  } catch (error) {
    return handleError(error)
  }
}
