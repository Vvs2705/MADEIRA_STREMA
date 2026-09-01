/**
 * ApiError — Tratamento padronizado de erros para route handlers
 *
 * Hierarquia:
 *   ApiError (base)
 *   ├── ValidationApiError  (400)
 *   ├── UnauthorizedError   (401)
 *   ├── ForbiddenError      (403)
 *   ├── NotFoundError       (404)
 *   ├── ConflictError       (409)
 *   ├── RateLimitApiError   (429)
 *   └── InternalError       (500)
 *
 * Uso:
 *   throw new NotFoundError('Produto não encontrado')
 *   throw new ConflictError('Email já cadastrado')
 */

import { NextResponse } from 'next/server'
import { ZodError } from 'zod'

// ---------------------------------------------------------------------------
// Tipos de resposta de erro
// ---------------------------------------------------------------------------

export interface ErrorDetail {
  field: string
  message: string
}

export interface ApiErrorResponse {
  error: string
  code: string
  details?: ErrorDetail[]
}

// ---------------------------------------------------------------------------
// Classe base
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly details?: ErrorDetail[]

  constructor(
    statusCode: number,
    message: string,
    code: string,
    details?: ErrorDetail[],
  ) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.code = code
    this.details = details
  }

  toResponse(): NextResponse<ApiErrorResponse> {
    const body: ApiErrorResponse = {
      error: this.message,
      code: this.code,
      ...(this.details ? { details: this.details } : {}),
    }
    return NextResponse.json(body, { status: this.statusCode })
  }
}

// ---------------------------------------------------------------------------
// Subclasses nomeadas
// ---------------------------------------------------------------------------

export class ValidationApiError extends ApiError {
  constructor(message: string, details?: ErrorDetail[]) {
    super(400, message, 'VALIDATION_ERROR', details)
    this.name = 'ValidationApiError'
  }
}

export class UnauthorizedError extends ApiError {
  constructor(message = 'Autenticação obrigatória') {
    super(401, message, 'UNAUTHORIZED')
    this.name = 'UnauthorizedError'
  }
}

export class ForbiddenError extends ApiError {
  constructor(message = 'Acesso negado') {
    super(403, message, 'FORBIDDEN')
    this.name = 'ForbiddenError'
  }
}

export class NotFoundError extends ApiError {
  constructor(message = 'Recurso não encontrado') {
    super(404, message, 'NOT_FOUND')
    this.name = 'NotFoundError'
  }
}

export class ConflictError extends ApiError {
  constructor(message: string) {
    super(409, message, 'CONFLICT')
    this.name = 'ConflictError'
  }
}

export class RateLimitApiError extends ApiError {
  readonly retryAfter: number

  constructor(retryAfter = 60) {
    super(429, `Rate limit atingido. Tente novamente em ${retryAfter}s`, 'RATE_LIMITED')
    this.name = 'RateLimitApiError'
    this.retryAfter = retryAfter
  }

  toResponse(): NextResponse<ApiErrorResponse> {
    return NextResponse.json(
      { error: this.message, code: this.code },
      {
        status: 429,
        headers: { 'Retry-After': String(this.retryAfter) },
      },
    )
  }
}

export class InternalError extends ApiError {
  constructor(message = 'Erro interno do servidor') {
    super(500, message, 'INTERNAL_ERROR')
    this.name = 'InternalError'
  }
}

// ---------------------------------------------------------------------------
// Handler global — converte qualquer exceção em NextResponse
// ---------------------------------------------------------------------------

/**
 * Converte qualquer exceção em NextResponse padronizado.
 * Nunca expõe detalhes internos em produção.
 */
export function handleError(error: unknown): NextResponse<ApiErrorResponse> {
  // Erros de domínio tipados — retornar diretamente
  if (error instanceof ApiError) {
    return error.toResponse()
  }

  // ZodError — normalizar para ValidationApiError
  if (error instanceof ZodError) {
    const details: ErrorDetail[] = error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }))
    return new ValidationApiError('Dados de entrada inválidos', details).toResponse()
  }

  // Erro genérico — nunca expor stack trace em produção
  const isDev = process.env.NODE_ENV !== 'production'
  const message = isDev && error instanceof Error
    ? error.message
    : 'Erro interno do servidor'

  if (process.env.NODE_ENV !== 'test') {
    console.error('[API] Erro não tratado:', error)
  }

  return NextResponse.json(
    { error: message, code: 'INTERNAL_ERROR' },
    { status: 500 },
  )
}

// ---------------------------------------------------------------------------
// withErrorHandler — wrapper para route handlers (elimina try/catch repetitivo)
// ---------------------------------------------------------------------------

type RouteHandler<T = unknown> = () => Promise<NextResponse<T>>

/**
 * Envolve uma route handler com tratamento de erros global.
 *
 * Uso:
 *   export const GET = withErrorHandler(async () => { ... })
 */
export function withErrorHandler<T = unknown>(
  handler: RouteHandler<T>,
): () => Promise<NextResponse<T | ApiErrorResponse>> {
  return async () => {
    try {
      return await handler()
    } catch (error) {
      return handleError(error) as NextResponse<T | ApiErrorResponse>
    }
  }
}
