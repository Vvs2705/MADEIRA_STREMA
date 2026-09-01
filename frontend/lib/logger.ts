/**
 * Audit Logger — Strema
 *
 * Registra ações críticas na tabela AuditLog do banco.
 * NUNCA loga: senhas, tokens, dados de cartão, dados pessoais sensíveis.
 *
 * Uso: chamar logAction nas route handlers após operações de escrita.
 */

import { prisma } from '@/lib/db'

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type AuditAction =
  | 'USER_REGISTER'
  | 'USER_LOGIN'
  | 'USER_LOGIN_FAILED'
  | 'USER_LOGOUT'
  | 'USER_UPDATE'
  | 'USER_DELETE'
  | 'PASSWORD_CHANGE'
  | 'SESSION_CREATE'
  | 'SESSION_REVOKE'
  | 'PRODUCT_CREATE'
  | 'PRODUCT_UPDATE'
  | 'PRODUCT_DELETE'
  | 'CART_ADD_ITEM'
  | 'CART_UPDATE_ITEM'
  | 'CART_REMOVE_ITEM'
  | 'CART_CLEAR'
  | 'ORDER_CREATE'
  | 'ORDER_STATUS_UPDATE'
  | 'ORDER_CANCEL'
  | 'PAYMENT_INITIATED'
  | 'PAYMENT_SUCCESS'
  | 'PAYMENT_FAILED'
  | 'ADMIN_ACCESS'
  | 'RATE_LIMIT_HIT'

export interface LogActionParams {
  userId?: string
  action: AuditAction
  resourceType: string
  resourceId: string
  details?: Record<string, unknown>
  ipAddress?: string
  userAgent?: string
}

// ---------------------------------------------------------------------------
// Sanitização de detalhes — nunca logar dados sensíveis
// ---------------------------------------------------------------------------

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'password_hash',
  'token',
  'accessToken',
  'refreshToken',
  'refresh_token',
  'stripePaymentId',
  'stripe_payment_id',
  'cardNumber',
  'cvv',
  'encryptionKey',
])

function sanitizeDetails(
  details: Record<string, unknown>,
): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(details)) {
    if (SENSITIVE_KEYS.has(key)) {
      sanitized[key] = '[REDACTED]'
    } else if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      sanitized[key] = sanitizeDetails(value as Record<string, unknown>)
    } else {
      sanitized[key] = value
    }
  }

  return sanitized
}

// ---------------------------------------------------------------------------
// logAction — registra ação no banco
// ---------------------------------------------------------------------------

/**
 * Registra uma ação crítica na tabela audit_logs.
 * Falha silenciosamente (não bloqueia a operação principal).
 */
export async function logAction(params: LogActionParams): Promise<void> {
  const { userId, action, resourceType, resourceId, details, ipAddress, userAgent } =
    params

  const sanitized = details ? sanitizeDetails(details) : undefined

  try {
    await prisma.auditLog.create({
      data: {
        userId: userId ?? null,
        action,
        resourceType,
        resourceId,
        details: (sanitized ?? undefined) as any,
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
      },
    })
  } catch (err) {
    // Log para console de sistema (não para usuário), sem dados sensíveis
    if (process.env.NODE_ENV !== 'test') {
      console.error('[AuditLog] Falha ao registrar ação:', action, resourceType, err)
    }
  }
}

// ---------------------------------------------------------------------------
// logError — registra erros de sistema sem stack traces sensíveis
// ---------------------------------------------------------------------------

export interface LogErrorParams {
  error: unknown
  userId?: string
  context: string
  ipAddress?: string
}

/**
 * Loga um erro de sistema de forma segura.
 * Extrai apenas mensagem do erro — nunca stack trace completo em produção.
 */
export async function logError(params: LogErrorParams): Promise<void> {
  const { error, userId, context, ipAddress } = params

  const message =
    error instanceof Error ? error.message : String(error)

  // Em produção: sem stack trace (evita vazamento de info interna)
  const details: Record<string, unknown> = {
    context,
    message,
    ...(process.env.NODE_ENV !== 'production' && error instanceof Error
      ? { stack: error.stack }
      : {}),
  }

  await logAction({
    userId,
    action: 'ADMIN_ACCESS', // reusar como categoria de erro de sistema
    resourceType: 'System',
    resourceId: context,
    details,
    ipAddress,
  })
}

// ---------------------------------------------------------------------------
// getAuditTrail — para admin visualizar histórico
// ---------------------------------------------------------------------------

export interface AuditTrailOptions {
  userId?: string
  action?: AuditAction
  resourceType?: string
  limit?: number
  offset?: number
}

/**
 * Retorna histórico de auditoria filtrado.
 * Apenas para uso em endpoints admin autenticados.
 */
export async function getAuditTrail(options: AuditTrailOptions = {}) {
  const { userId, action, resourceType, limit = 50, offset = 0 } = options

  return prisma.auditLog.findMany({
    where: {
      ...(userId ? { userId } : {}),
      ...(action ? { action } : {}),
      ...(resourceType ? { resourceType } : {}),
    },
    orderBy: { timestamp: 'desc' },
    take: Math.min(limit, 500), // cap de segurança
    skip: offset,
    select: {
      id: true,
      userId: true,
      action: true,
      resourceType: true,
      resourceId: true,
      details: true,
      ipAddress: true,
      timestamp: true,
      // userAgent omitido por padrão (muito verboso)
    },
  })
}
