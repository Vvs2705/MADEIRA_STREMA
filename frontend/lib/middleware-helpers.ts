/**
 * Middleware Helpers — Strema
 *
 * Funções auxiliares para uso nas route handlers do Next.js App Router.
 * Não confundir com middleware.ts (arquivo raiz) — este arquivo contém
 * helpers que as route handlers importam diretamente.
 *
 * Uso em route handlers:
 *   const { userId, role } = await requireAuth(request)
 *   await requireAdmin(request)
 *   await validateRequest(CreateProductSchema, request)
 */

import { NextRequest, NextResponse } from 'next/server'
import { ZodSchema, ZodError } from 'zod'
import { verifyAccessToken, extractClientIp } from '@/lib/security'
import { logAction } from '@/lib/logger'
import type { UserRole } from '@prisma/client'

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export interface AuthContext {
  userId: string
  role: UserRole
}

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly status: 401 | 403 = 401,
  ) {
    super(message)
    this.name = 'AuthError'
  }
}

export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly issues: ZodError['issues'],
  ) {
    super(message)
    this.name = 'ValidationError'
  }
}

export class RateLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super(`Rate limit atingido. Tente novamente em ${retryAfterSeconds}s`)
    this.name = 'RateLimitError'
  }
}

// ---------------------------------------------------------------------------
// Rate Limiter — Token Bucket (in-memory, por IP e por usuário)
// Em produção use Redis (Upstash) para rate limit distribuído
// ---------------------------------------------------------------------------

interface BucketState {
  tokens: number
  lastRefill: number
}

const buckets = new Map<string, BucketState>()

const RATE_LIMIT_CONFIGS = {
  default: { capacity: 60, refillRate: 1, windowMs: 60_000 },    // 60 req/min
  auth: { capacity: 5, refillRate: 0.1, windowMs: 60_000 },      // 5 tentativas/min
  admin: { capacity: 120, refillRate: 2, windowMs: 60_000 },     // 120 req/min (admin)
} as const

type RateLimitProfile = keyof typeof RATE_LIMIT_CONFIGS

/**
 * Token bucket rate limiter.
 * Retorna true se a requisição é permitida, false se deve ser bloqueada.
 */
export function checkRateLimit(
  key: string,
  profile: RateLimitProfile = 'default',
): boolean {
  const config = RATE_LIMIT_CONFIGS[profile]
  const now = Date.now()
  const state = buckets.get(key) ?? { tokens: config.capacity, lastRefill: now }

  // Refill tokens baseado no tempo decorrido
  const elapsed = now - state.lastRefill
  const refilled = Math.floor((elapsed / config.windowMs) * config.capacity)
  const tokens = Math.min(config.capacity, state.tokens + refilled)
  const lastRefill = refilled > 0 ? now : state.lastRefill

  if (tokens < 1) {
    buckets.set(key, { tokens, lastRefill })
    return false
  }

  buckets.set(key, { tokens: tokens - 1, lastRefill })
  return true
}

// ---------------------------------------------------------------------------
// requireAuth — extrai e valida JWT do header Authorization
// ---------------------------------------------------------------------------

/**
 * Verifica JWT e retorna {userId, role}.
 * Lança AuthError se token ausente ou inválido.
 */
export function requireAuth(request: NextRequest): AuthContext {
  const authHeader = request.headers.get('authorization')

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AuthError('Token de autenticação obrigatório', 401)
  }

  const token = authHeader.slice(7)

  try {
    const payload = verifyAccessToken(token)
    return { userId: payload.sub, role: payload.role }
  } catch {
    throw new AuthError('Token inválido ou expirado', 401)
  }
}

// ---------------------------------------------------------------------------
// requireAdmin / requireCustomer
// ---------------------------------------------------------------------------

/**
 * Verifica que o usuário é ADMIN.
 * Lança AuthError 403 se não for.
 */
export function requireAdmin(request: NextRequest): AuthContext {
  const ctx = requireAuth(request)

  if (ctx.role !== 'ADMIN') {
    throw new AuthError('Acesso restrito a administradores', 403)
  }

  return ctx
}

/**
 * Verifica que o usuário é CUSTOMER (ou ADMIN — admins podem tudo).
 */
export function requireCustomer(request: NextRequest): AuthContext {
  const ctx = requireAuth(request)

  if (ctx.role !== 'CUSTOMER' && ctx.role !== 'ADMIN') {
    throw new AuthError('Acesso negado', 403)
  }

  return ctx
}

// ---------------------------------------------------------------------------
// validateRequest — parse e valida body com Zod
// ---------------------------------------------------------------------------

/**
 * Lê e valida o body JSON do request com um schema Zod.
 * Lança ValidationError se inválido.
 */
export async function validateRequest<T>(
  schema: ZodSchema<T>,
  request: NextRequest,
): Promise<T> {
  let body: unknown

  try {
    body = await request.json()
  } catch {
    throw new ValidationError('Body inválido — esperado JSON', [])
  }

  const result = schema.safeParse(body)

  if (!result.success) {
    throw new ValidationError('Dados de entrada inválidos', result.error.issues)
  }

  return result.data
}

// ---------------------------------------------------------------------------
// applyRateLimit — para uso em route handlers
// ---------------------------------------------------------------------------

/**
 * Aplica rate limiting por IP.
 * Lança RateLimitError se limite atingido.
 * Loga a ocorrência em AuditLog.
 */
export async function applyRateLimit(
  request: NextRequest,
  profile: RateLimitProfile = 'default',
  userId?: string,
): Promise<void> {
  const ip = extractClientIp(
    request.headers.get('x-forwarded-for'),
    request.headers.get('x-real-ip'),
  )

  const key = userId ? `user:${userId}:${profile}` : `ip:${ip}:${profile}`
  const allowed = checkRateLimit(key, profile)

  if (!allowed) {
    await logAction({
      userId,
      action: 'RATE_LIMIT_HIT',
      resourceType: 'RateLimit',
      resourceId: ip,
      details: { profile, key },
      ipAddress: ip,
    })
    throw new RateLimitError(60)
  }
}

// ---------------------------------------------------------------------------
// handleApiError — converte erros em NextResponse padronizado
// ---------------------------------------------------------------------------

/**
 * Converte exceções tipadas em NextResponse JSON.
 * Usar no catch de todas as route handlers.
 */
export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AuthError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    )
  }

  if (error instanceof ValidationError) {
    return NextResponse.json(
      {
        error: 'Dados inválidos',
        issues: error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      },
      { status: 422 },
    )
  }

  if (error instanceof RateLimitError) {
    return NextResponse.json(
      { error: error.message },
      {
        status: 429,
        headers: { 'Retry-After': String(error.retryAfterSeconds) },
      },
    )
  }

  // Erro inesperado — nunca expor detalhes em produção
  if (process.env.NODE_ENV !== 'production') {
    console.error('[API Error]', error)
  }

  return NextResponse.json(
    { error: 'Erro interno do servidor' },
    { status: 500 },
  )
}
