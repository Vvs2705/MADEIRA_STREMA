/**
 * POST /api/auth/register
 *
 * Cria novo usuário, gera tokens e define cookie de refresh.
 * Retorna: { user, accessToken, refreshToken }
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import {
  hashPassword,
  generateJWT,
  generateRefreshToken,
  hashRefreshToken,
  sanitizeEmail,
  sanitizeInput,
  extractClientIp,
} from '@/lib/security'
import { RegisterSchema } from '@/lib/validators'
import { handleError, ConflictError, ValidationApiError } from '@/lib/api-error'
import { logAction } from '@/lib/logger'
import { applyRateLimit } from '@/lib/middleware-helpers'

const REFRESH_COOKIE = 'strema_refresh'
const REFRESH_TTL_DAYS = 30

export async function POST(request: NextRequest) {
  try {
    // Rate limiting — evitar brute force em registro
    await applyRateLimit(request, 'auth')

    // Validação Zod
    let body: unknown
    try {
      body = await request.json()
    } catch {
      throw new ValidationApiError('Body JSON inválido')
    }

    const parsed = RegisterSchema.safeParse(body)
    if (!parsed.success) {
      return handleError(parsed.error)
    }

    const { name, email, password, company, cnpj, phone } = parsed.data

    // Normalização
    const normalizedEmail = sanitizeEmail(email)
    const normalizedName = sanitizeInput(name)

    // Verificar email duplicado
    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    })

    if (existing) {
      throw new ConflictError('Este email já está cadastrado')
    }

    // Verificar CNPJ duplicado (se fornecido)
    if (cnpj) {
      const existingCnpj = await prisma.user.findUnique({
        where: { cnpj },
        select: { id: true },
      })
      if (existingCnpj) {
        throw new ConflictError('Este CNPJ já está cadastrado')
      }
    }

    // Hash da senha
    const passwordHash = await hashPassword(password)

    // Criar usuário
    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        name: normalizedName,
        company: company ?? null,
        cnpj: cnpj ?? null,
        phone: phone ?? null,
        role: 'CUSTOMER',
      },
      select: {
        id: true,
        email: true,
        name: true,
        company: true,
        role: true,
        createdAt: true,
      },
    })

    // Gerar tokens
    const { accessToken, refreshToken: rawRefreshToken } = generateJWT(user.id, user.role)
    const opaqueRefresh = generateRefreshToken()
    const refreshHash = await hashRefreshToken(opaqueRefresh)

    const ip = extractClientIp(
      request.headers.get('x-forwarded-for'),
      request.headers.get('x-real-ip'),
    )

    // Salvar sessão (refresh token como hash)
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

    // Audit log — sem dados pessoais além do userId
    await logAction({
      userId: user.id,
      action: 'USER_REGISTER',
      resourceType: 'User',
      resourceId: user.id,
      details: { company: company ?? null },
      ipAddress: ip,
      userAgent: request.headers.get('user-agent') ?? undefined,
    })

    // Resposta — cookie httpOnly para o refresh token opaco
    const response = NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          company: user.company,
          role: user.role,
        },
        accessToken,
        // Expõe o JWT refresh apenas no corpo — o opaco vai no cookie
        refreshToken: rawRefreshToken,
      },
      { status: 201 },
    )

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
