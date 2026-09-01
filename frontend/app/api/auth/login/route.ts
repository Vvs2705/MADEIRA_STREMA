/**
 * POST /api/auth/login
 *
 * Autentica usuário com email + senha.
 * Retorna: { user, accessToken } — refresh token em cookie httpOnly.
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import {
  verifyPassword,
  generateJWT,
  generateRefreshToken,
  hashRefreshToken,
  sanitizeEmail,
  extractClientIp,
} from '@/lib/security'
import { LoginSchema } from '@/lib/validators'
import {
  handleError,
  UnauthorizedError,
  ValidationApiError,
} from '@/lib/api-error'
import { logAction } from '@/lib/logger'
import { checkRateLimit, extractIdentifier } from '@/lib/rate-limit'

const REFRESH_COOKIE = 'strema_refresh'
const REFRESH_TTL_DAYS = 30

export async function POST(request: NextRequest) {
  try {
    // Rate limiting distribuído — 5 tentativas por 15 minutos
    const identifier = extractIdentifier(request, 'ip')
    const rateLimitResult = await checkRateLimit(identifier, 'login')
    if (!rateLimitResult.allowed) {
      const resetIn = Math.ceil((rateLimitResult.resetAt - Date.now()) / 1000)
      return NextResponse.json(
        {
          error: `Muitas tentativas de login. Tente novamente em ${resetIn} segundos.`,
          code: 'RATE_LIMIT_EXCEEDED',
        },
        { status: 429 }
      )
    }

    let body: unknown
    try {
      body = await request.json()
    } catch {
      throw new ValidationApiError('Body JSON inválido')
    }

    const parsed = LoginSchema.safeParse(body)
    if (!parsed.success) {
      return handleError(parsed.error)
    }

    const { email, password } = parsed.data
    const normalizedEmail = sanitizeEmail(email)

    const ip = extractClientIp(
      request.headers.get('x-forwarded-for'),
      request.headers.get('x-real-ip'),
    )

    // Buscar usuário — select mínimo
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        email: true,
        name: true,
        company: true,
        role: true,
        passwordHash: true,
      },
    })

    // Mensagem genérica — não revelar se email existe ou não
    if (!user) {
      await logAction({
        action: 'USER_LOGIN_FAILED',
        resourceType: 'User',
        resourceId: 'unknown',
        details: { reason: 'user_not_found' },
        ipAddress: ip,
      })
      throw new UnauthorizedError('Email ou senha incorretos')
    }

    const valid = await verifyPassword(password, user.passwordHash)

    if (!valid) {
      await logAction({
        userId: user.id,
        action: 'USER_LOGIN_FAILED',
        resourceType: 'User',
        resourceId: user.id,
        details: { reason: 'wrong_password' },
        ipAddress: ip,
      })
      throw new UnauthorizedError('Email ou senha incorretos')
    }

    // Gerar tokens
    const { accessToken } = generateJWT(user.id, user.role)
    const opaqueRefresh = generateRefreshToken()
    const refreshHash = await hashRefreshToken(opaqueRefresh)

    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + REFRESH_TTL_DAYS)

    await prisma.session.create({
      data: {
        userId: user.id,
        refreshToken: refreshHash,
        expiresAt,
        ipAddress: ip,
        userAgent: request.headers.get('user-agent') ?? null,
      },
    })

    await logAction({
      userId: user.id,
      action: 'USER_LOGIN',
      resourceType: 'User',
      resourceId: user.id,
      ipAddress: ip,
      userAgent: request.headers.get('user-agent') ?? undefined,
    })

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        company: user.company,
        role: user.role,
      },
      accessToken,
    })

    response.cookies.set(REFRESH_COOKIE, opaqueRefresh, {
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
