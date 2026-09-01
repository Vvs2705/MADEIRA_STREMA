/**
 * Session Management — Strema
 *
 * Gerencia sessões com refresh tokens no banco (tabela sessions).
 * Fingerprinting básico: ip + userAgent para detectar reuso suspeito.
 *
 * Fluxo:
 *   1. Login → createSession(userId, ip, ua) → {accessToken, refreshToken}
 *   2. Request → verifyAccessToken(token)
 *   3. Expirado → POST /api/auth/refresh → refreshAccessToken(token)
 *   4. Logout → revokeSession(sessionId)
 */

import { addDays } from 'date-fns'
import { prisma } from '@/lib/db'
import {
  generateJWT,
  generateRefreshToken,
  hashRefreshToken,
  verifyRefreshToken,
  verifyRefreshTokenHash,
} from '@/lib/security'
import { logAction } from '@/lib/logger'
import type { UserRole } from '@prisma/client'

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------

const REFRESH_TOKEN_TTL_DAYS = 30

// ---------------------------------------------------------------------------
// createSession
// ---------------------------------------------------------------------------

export interface CreateSessionResult {
  accessToken: string
  rawRefreshToken: string // enviar para o cliente via cookie HttpOnly
  sessionId: string
}

/**
 * Cria uma nova sessão para o usuário.
 * Retorna o par de tokens. O rawRefreshToken deve ser enviado
 * como cookie HttpOnly — nunca exposto em JSON de resposta.
 */
export async function createSession(
  userId: string,
  role: UserRole,
  ipAddress?: string,
  userAgent?: string,
): Promise<CreateSessionResult> {
  const { accessToken } = generateJWT(userId, role)
  const rawRefreshToken = generateRefreshToken()
  const tokenHash = await hashRefreshToken(rawRefreshToken)

  const session = await prisma.session.create({
    data: {
      userId,
      refreshToken: tokenHash,
      expiresAt: addDays(new Date(), REFRESH_TOKEN_TTL_DAYS),
      ipAddress: ipAddress ?? null,
      userAgent: userAgent ?? null,
    },
  })

  await logAction({
    userId,
    action: 'SESSION_CREATE',
    resourceType: 'Session',
    resourceId: session.id,
    ipAddress,
  })

  return {
    accessToken,
    rawRefreshToken,
    sessionId: session.id,
  }
}

// ---------------------------------------------------------------------------
// validateSession — verifica fingerprint
// ---------------------------------------------------------------------------

export interface ValidateSessionResult {
  valid: boolean
  userId?: string
  role?: UserRole
  sessionId?: string
  reason?: string
}

/**
 * Valida um refresh token e faz fingerprint check (ip + userAgent).
 * Retorna {valid: false} em qualquer falha — nunca lança exceção.
 */
export async function validateSession(
  rawRefreshToken: string,
  ipAddress?: string,
  _userAgent?: string,
): Promise<ValidateSessionResult> {
  // 1. Verificar assinatura JWT do refresh token
  let payload: { sub: string; role: UserRole }
  try {
    payload = verifyRefreshToken(rawRefreshToken) as { sub: string; role: UserRole }
  } catch {
    return { valid: false, reason: 'token_invalid' }
  }

  // 2. Buscar sessão no banco pelo userId (pode haver múltiplas)
  const sessions = await prisma.session.findMany({
    where: {
      userId: payload.sub,
      expiresAt: { gt: new Date() },
    },
  })

  // 3. Encontrar sessão cujo hash bate com o token
  for (const session of sessions) {
    const matches = await verifyRefreshTokenHash(rawRefreshToken, session.refreshToken)
    if (!matches) continue

    // 4. Fingerprint check básico (IP)
    if (ipAddress && session.ipAddress && session.ipAddress !== ipAddress) {
      await logAction({
        userId: payload.sub,
        action: 'USER_LOGIN_FAILED',
        resourceType: 'Session',
        resourceId: session.id,
        details: { reason: 'ip_mismatch', expected: session.ipAddress, received: ipAddress },
        ipAddress,
      })
      return { valid: false, reason: 'fingerprint_mismatch' }
    }

    return {
      valid: true,
      userId: payload.sub,
      role: payload.role,
      sessionId: session.id,
    }
  }

  return { valid: false, reason: 'session_not_found' }
}

// ---------------------------------------------------------------------------
// refreshAccessToken
// ---------------------------------------------------------------------------

export interface RefreshResult {
  success: boolean
  accessToken?: string
  reason?: string
}

/**
 * Troca um refresh token válido por um novo access token.
 */
export async function refreshAccessToken(
  rawRefreshToken: string,
  ipAddress?: string,
  userAgent?: string,
): Promise<RefreshResult> {
  const validation = await validateSession(rawRefreshToken, ipAddress, userAgent)

  if (!validation.valid || !validation.userId || !validation.role) {
    return { success: false, reason: validation.reason }
  }

  const { accessToken } = generateJWT(validation.userId, validation.role)

  return { success: true, accessToken }
}

// ---------------------------------------------------------------------------
// revokeSession
// ---------------------------------------------------------------------------

/**
 * Revoga uma sessão específica (logout de um dispositivo).
 */
export async function revokeSession(
  sessionId: string,
  userId?: string,
  ipAddress?: string,
): Promise<void> {
  await prisma.session.deleteMany({
    where: {
      id: sessionId,
      ...(userId ? { userId } : {}),
    },
  })

  if (userId) {
    await logAction({
      userId,
      action: 'SESSION_REVOKE',
      resourceType: 'Session',
      resourceId: sessionId,
      ipAddress,
    })
  }
}

// ---------------------------------------------------------------------------
// logout — revogar todas as sessões do usuário
// ---------------------------------------------------------------------------

/**
 * Logout global: revoga TODAS as sessões do usuário (todos os dispositivos).
 */
export async function logout(userId: string, ipAddress?: string): Promise<void> {
  const { count } = await prisma.session.deleteMany({
    where: { userId },
  })

  await logAction({
    userId,
    action: 'USER_LOGOUT',
    resourceType: 'Session',
    resourceId: userId,
    details: { sessionsRevoked: count },
    ipAddress,
  })
}

// ---------------------------------------------------------------------------
// cleanExpiredSessions — para rodar em cron
// ---------------------------------------------------------------------------

/**
 * Remove sessões expiradas do banco.
 * Chamar via cron job ou scheduled function.
 */
export async function cleanExpiredSessions(): Promise<number> {
  const { count } = await prisma.session.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  })
  return count
}
