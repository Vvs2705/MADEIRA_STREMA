/**
 * Next.js Middleware — Strema
 *
 * Executado em todas as requisições antes das route handlers.
 * Responsabilidades:
 *   - Proteção de rotas (redirect para /login se não autenticado)
 *   - Proteção de rotas admin
 *   - Enforçar HTTPS em produção
 *   - Adicionar headers de segurança (Content-Security-Policy, HSTS, etc.)
 *
 * Rate limiting global é feito nas route handlers via middleware-helpers.ts
 * (middleware Edge Runtime não suporta Prisma/bcrypt).
 */

import { NextRequest, NextResponse } from 'next/server'

// ---------------------------------------------------------------------------
// Rotas protegidas
// ---------------------------------------------------------------------------

const PROTECTED_CUSTOMER_ROUTES = [
  '/conta',
  '/checkout',
  '/pedidos',
  '/carrinho/finalizar',
]

const PROTECTED_ADMIN_ROUTES = ['/admin']

// Rotas públicas dentro de /admin (login admin)
const PUBLIC_ADMIN_ROUTES = ['/admin/login']

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isProtectedCustomerRoute(pathname: string): boolean {
  return PROTECTED_CUSTOMER_ROUTES.some((route) => pathname.startsWith(route))
}

function isProtectedAdminRoute(pathname: string): boolean {
  return (
    PROTECTED_ADMIN_ROUTES.some((route) => pathname.startsWith(route)) &&
    !PUBLIC_ADMIN_ROUTES.some((route) => pathname === route)
  )
}

function enforceHttps(request: NextRequest): NextResponse | null {
  if (process.env.NODE_ENV !== 'production') return null

  const proto = request.headers.get('x-forwarded-proto')
  if (proto === 'http') {
    return NextResponse.redirect(
      `https://${request.headers.get('host')}${request.nextUrl.pathname}`,
      { status: 301 },
    )
  }

  return null
}

function getTokenFromRequest(request: NextRequest): string | null {
  // Tentar cookie primeiro (mais seguro), depois Authorization header
  return (
    request.cookies.get('strema_access_token')?.value ??
    request.headers.get('authorization')?.replace('Bearer ', '') ??
    null
  )
}

/**
 * Decodifica JWT SEM validar assinatura — apenas lê exp para redirect.
 *
 * ⚠️  IMPORTANTE: Este é apenas um check rápido para UX (redirect se token expirado).
 * A validação REAL de assinatura ocorre nos route handlers via verifyAccessToken().
 *
 * Se o middleware permitir passagem de um JWT com assinatura inválida,
 * o route handler o rejeitará. Isso é aceitável porque:
 * - Edge runtime não pode rodar crypto pesado (verificação de assinatura)
 * - O cost de permitir um JWT inválido é baixo (route handler barra)
 * - A performance é crítica no middleware
 */
function decodeJWTPayload(token: string): { role?: string; exp?: number } | null {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    return payload
  } catch {
    return null
  }
}

function isTokenExpired(exp?: number): boolean {
  if (!exp) return true
  return Date.now() >= exp * 1000
}

// ---------------------------------------------------------------------------
// Headers de segurança
// ---------------------------------------------------------------------------

function addSecurityHeaders(response: NextResponse): NextResponse {
  const headers = response.headers

  // Impede clickjacking
  headers.set('X-Frame-Options', 'DENY')

  // Impede MIME sniffing
  headers.set('X-Content-Type-Options', 'nosniff')

  // XSS Filter legado (browsers antigos)
  headers.set('X-XSS-Protection', '1; mode=block')

  // Controle de referrer
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')

  // Restringe features de browser
  headers.set(
    'Permissions-Policy',
    'geolocation=(), microphone=(), camera=(), payment=(self)',
  )

  // HSTS em produção (força HTTPS por 1 ano)
  if (process.env.NODE_ENV === 'production') {
    headers.set(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains; preload',
    )
  }

  // Content Security Policy — sem unsafe-inline (prevenir XSS)
  // Scripts inline devem usar nonce ou estar em arquivos separados
  // Em desenvolvimento: permitir 'unsafe-eval' para React Refresh (hot reload)
  // Em produção: CSP rigorosa sem unsafe-eval
  const scriptSrc = process.env.NODE_ENV === 'development'
    ? "'self' 'unsafe-eval' https://js.stripe.com https://accounts.google.com"
    : "'self' https://js.stripe.com https://accounts.google.com"

  const csp = [
    "default-src 'self'",
    // Scripts: apenas Stripe e Google OAuth, sem inline (com unsafe-eval em dev)
    `script-src ${scriptSrc}`,
    // Styles: sem unsafe-inline, mas permitir fonts do Google
    "style-src 'self' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https: blob:",
    "connect-src 'self' https://api.stripe.com https://accounts.google.com",
    "frame-src https://js.stripe.com https://hooks.stripe.com https://accounts.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
  ].join('; ')

  headers.set('Content-Security-Policy', csp)

  // Remove headers que revelam stack
  headers.delete('X-Powered-By')
  headers.delete('Server')

  return response
}

// ---------------------------------------------------------------------------
// Middleware principal
// ---------------------------------------------------------------------------

export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl

  // 1. Enforçar HTTPS em produção
  const httpsRedirect = enforceHttps(request)
  if (httpsRedirect) return httpsRedirect

  // 2. Verificar rotas protegidas de admin
  if (isProtectedAdminRoute(pathname)) {
    const token = getTokenFromRequest(request)

    if (!token) {
      const url = request.nextUrl.clone()
      url.pathname = '/admin/login'
      url.searchParams.set('from', pathname)
      return NextResponse.redirect(url)
    }

    const payload = decodeJWTPayload(token)

    if (!payload || isTokenExpired(payload.exp)) {
      const url = request.nextUrl.clone()
      url.pathname = '/admin/login'
      url.searchParams.set('from', pathname)
      const response = NextResponse.redirect(url)
      response.cookies.delete('strema_access_token')
      return response
    }

    if (payload.role !== 'ADMIN') {
      const url = request.nextUrl.clone()
      url.pathname = '/acesso-negado'
      return NextResponse.redirect(url)
    }
  }

  // 3. Verificar rotas protegidas de customer
  if (isProtectedCustomerRoute(pathname)) {
    const token = getTokenFromRequest(request)

    if (!token) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('from', pathname)
      return NextResponse.redirect(url)
    }

    const payload = decodeJWTPayload(token)

    if (!payload || isTokenExpired(payload.exp)) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('from', pathname)
      const response = NextResponse.redirect(url)
      response.cookies.delete('strema_access_token')
      return response
    }
  }

  // 4. Continuar com headers de segurança
  const response = NextResponse.next()
  return addSecurityHeaders(response)
}

// ---------------------------------------------------------------------------
// Matcher — aplicar em todas as rotas exceto static e _next
// ---------------------------------------------------------------------------

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|css|js)).*)',
  ],
}
