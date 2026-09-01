/**
 * POST /api/auth/refresh
 *
 * Renova o access token a partir do refresh token opaco no cookie.
 * Estratégia: refresh token rotation (novo cookie a cada refresh).
 * Retorna: { accessToken }
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import {
  generateJWT,
  generateRefreshToken,
  hashRefreshToken,
  verifyRefreshTokenHash,
  extractClientIp,
} from '@/lib/security'
import { handleError, UnauthorizedError } from '@/lib/api-error'
import { logAction } from '@/lib/logger'

const REFRESH_COOKIE = 'strema_refresh'
const REFRESH_TTL_DAYS = 30

export async function POST(request: NextRequest) {
  try {
    const opaqueToken = request.cookies.get(REFRESH_COOKIE)?.value

    if (!opaqueToken) {
      throw new UnauthorizedError('Refresh token ausente')
    }

    const ip = extractClientIp(
      request.headers.get('x-forwarded-for'),
      request.headers.get('x-real-ip'),
    )

    // Buscar sessões válidas (não expiradas) para o usuário
    // Estratégia: verificar todas as sessões ativas com bcrypt
    // Em produção com muitos usuários, adicionar um hash blake2b como índice
    const activeSessions = await prisma.session.findMany({
      where: {
        expiresAt: { gt: new Date() },
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
          },
        },
      },
      // Limitar para evitar N+1 em escala — em produção usar Redis
      take: 1000,
    })

    // Encontrar a sessão que corresponde ao token
    let matchedSession: (typeof activeSessions)[number] | null = null

    for (const session of activeSessions) {
      const matches = await verifyRefreshTokenHash(opaqueToken, session.refreshToken)
      if (matches) {
        matchedSession = session
        break
      }
    }

    if (!matchedSession) {
      throw new UnauthorizedError('Refresh token inválido ou expirado')
    }

    const { user } = matchedSession

    // Rotation: invalidar sessão antiga, criar nova
    const newOpaqueRefresh = generateRefreshToken()
    const newRefreshHash = await hashRefreshToken(newOpaqueRefresh)

    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + REFRESH_TTL_DAYS)

    await prisma.$transaction([
      prisma.session.delete({ where: { id: matchedSession.id } }),
      prisma.session.create({
        data: {
          userId: user.id,
          refreshToken: newRefreshHash,
          expiresAt,
          ipAddress: ip,
          userAgent: request.headers.get('user-agent') ?? null,
        },
      }),
    ])

    const { accessToken } = generateJWT(user.id, user.role)

    await logAction({
      userId: user.id,
      action: 'SESSION_CREATE',
      resourceType: 'Session',
      resourceId: user.id,
      details: { reason: 'token_refresh' },
      ipAddress: ip,
    })

    const response = NextResponse.json({ accessToken })

    response.cookies.set(REFRESH_COOKIE, newOpaqueRefresh, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/auth',
      maxAge: REFRESH_TTL_DAYS * 24 * 60 * 60,
    })

    return response
  } catch (error) {
    return handleError(error)
  }
}
