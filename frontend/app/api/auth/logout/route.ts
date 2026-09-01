/**
 * POST /api/auth/logout
 *
 * Revoga a sessão atual e limpa o cookie de refresh.
 * Retorna: { message }
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import {
  verifyRefreshTokenHash,
  extractClientIp,
} from '@/lib/security'
import { handleError } from '@/lib/api-error'
import { logAction } from '@/lib/logger'

const REFRESH_COOKIE = 'strema_refresh'

export async function POST(request: NextRequest) {
  try {
    const opaqueToken = request.cookies.get(REFRESH_COOKIE)?.value

    const ip = extractClientIp(
      request.headers.get('x-forwarded-for'),
      request.headers.get('x-real-ip'),
    )

    if (opaqueToken) {
      // Tentar revogar a sessão correspondente
      const activeSessions = await prisma.session.findMany({
        where: { expiresAt: { gt: new Date() } },
        select: { id: true, userId: true, refreshToken: true },
        take: 1000,
      })

      for (const session of activeSessions) {
        const matches = await verifyRefreshTokenHash(opaqueToken, session.refreshToken)
        if (matches) {
          await prisma.session.delete({ where: { id: session.id } })

          await logAction({
            userId: session.userId,
            action: 'SESSION_REVOKE',
            resourceType: 'Session',
            resourceId: session.id,
            details: { reason: 'logout' },
            ipAddress: ip,
          })

          await logAction({
            userId: session.userId,
            action: 'USER_LOGOUT',
            resourceType: 'User',
            resourceId: session.userId,
            ipAddress: ip,
          })
          break
        }
      }
    }

    // Sempre limpar o cookie, independente de encontrar a sessão
    const response = NextResponse.json({ message: 'Logout realizado com sucesso' })

    response.cookies.set(REFRESH_COOKIE, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/auth',
      maxAge: 0,
    })

    return response
  } catch (error) {
    return handleError(error)
  }
}
