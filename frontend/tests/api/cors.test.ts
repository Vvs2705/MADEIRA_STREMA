/**
 * tests/api/cors.test.ts
 *
 * Testes de integração: CORS Headers & Preflight
 *
 * Cobertura:
 * - OPTIONS preflight request retorna CORS headers corretos
 * - POST request com Origin header funciona
 * - stripe-signature header permitido em allowedHeaders
 * - Cross-origin requests permitidos para /api/*
 * - Credentials permitidas (HttpOnly cookies)
 * - Métodos HTTP permitidos (GET, POST, PUT, DELETE, OPTIONS)
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'

/**
 * Simular middleware CORS — próximo do next.config.js real
 */
function applyCorsHeaders(
  request: NextRequest,
  response: NextResponse
): NextResponse {
  const origin = request.headers.get('origin')
  const allowedOrigins = [
    'http://localhost:3000',
    'http://localhost:3001',
    'https://strema.vercel.app',
    'https://strema.com.br',
    'https://www.strema.com.br',
  ]

  // Verificar se origem é permitida
  if (origin && allowedOrigins.includes(origin)) {
    response.headers.set('Access-Control-Allow-Origin', origin)
  }

  // Headers permitidos (incluindo stripe-signature)
  response.headers.set(
    'Access-Control-Allow-Methods',
    'GET, POST, PUT, DELETE, OPTIONS'
  )

  response.headers.set(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, stripe-signature, X-Requested-With'
  )

  // Permitir credenciais (HttpOnly cookies)
  response.headers.set('Access-Control-Allow-Credentials', 'true')

  // Cache preflight por 1 dia
  response.headers.set('Access-Control-Max-Age', '86400')

  return response
}

function handleOptions(request: NextRequest): NextResponse {
  const response = new NextResponse(null, { status: 204 })
  return applyCorsHeaders(request, response)
}

describe('CORS - Preflight Requests', () => {
  describe('OPTIONS preflight', () => {
    it('OPTIONS request retorna 204 No Content', () => {
      const request = new NextRequest('http://localhost:3000/api/orders', {
        method: 'OPTIONS',
        headers: { origin: 'http://localhost:3000' },
      })

      const response = handleOptions(request)
      expect(response.status).toBe(204)
    })

    it('OPTIONS retorna Access-Control-Allow-Methods', () => {
      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'OPTIONS',
        headers: { origin: 'http://localhost:3000' },
      })

      const response = handleOptions(request)
      expect(response.headers.get('Access-Control-Allow-Methods')).toBe(
        'GET, POST, PUT, DELETE, OPTIONS'
      )
    })

    it('OPTIONS retorna Access-Control-Allow-Headers com stripe-signature', () => {
      const request = new NextRequest(
        'http://localhost:3000/api/webhook/stripe',
        {
          method: 'OPTIONS',
          headers: { origin: 'http://localhost:3000' },
        }
      )

      const response = handleOptions(request)
      const headers = response.headers.get('Access-Control-Allow-Headers')
      expect(headers).toContain('stripe-signature')
    })

    it('OPTIONS retorna Max-Age para cache', () => {
      const request = new NextRequest('http://localhost:3000/api/auth', {
        method: 'OPTIONS',
        headers: { origin: 'http://localhost:3000' },
      })

      const response = handleOptions(request)
      expect(response.headers.get('Access-Control-Max-Age')).toBe('86400')
    })
  })

  describe('Allowed origins', () => {
    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:3001',
      'https://strema.vercel.app',
      'https://strema.com.br',
      'https://www.strema.com.br',
    ]

    it.each(allowedOrigins)('origem %s é permitida', (origin) => {
      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'GET',
        headers: { origin },
      })

      const response = new NextResponse('OK')
      const corsResponse = applyCorsHeaders(request, response)
      expect(corsResponse.headers.get('Access-Control-Allow-Origin')).toBe(
        origin
      )
    })

    it('origem não permitida não recebe header CORS', () => {
      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'GET',
        headers: { origin: 'https://attacker.com' },
      })

      const response = new NextResponse('OK')
      const corsResponse = applyCorsHeaders(request, response)
      expect(corsResponse.headers.get('Access-Control-Allow-Origin')).toBeNull()
    })

    it('sem header origin não adiciona CORS', () => {
      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'GET',
      })

      const response = new NextResponse('OK')
      const corsResponse = applyCorsHeaders(request, response)
      // Sem origin header, não adiciona Access-Control-Allow-Origin
      expect(
        corsResponse.headers.get('Access-Control-Allow-Origin')
      ).toBeNull()
    })
  })

  describe('Credentials & HttpOnly cookies', () => {
    it('Access-Control-Allow-Credentials = true', () => {
      const request = new NextRequest('http://localhost:3000/api/auth', {
        method: 'GET',
        headers: { origin: 'http://localhost:3000' },
      })

      const response = new NextResponse('OK')
      const corsResponse = applyCorsHeaders(request, response)
      expect(
        corsResponse.headers.get('Access-Control-Allow-Credentials')
      ).toBe('true')
    })

    it('client pode enviar credentials em requisição cross-origin', () => {
      // Simulação: fetch com credentials: 'include'
      const request = new NextRequest('http://localhost:3000/api/cart', {
        method: 'GET',
        headers: {
          origin: 'https://strema.vercel.app',
          cookie: 'strema_access_token=abc123; strema_refresh=def456',
        },
      })

      const response = new NextResponse('OK')
      const corsResponse = applyCorsHeaders(request, response)

      // CORS permite credenciais
      expect(
        corsResponse.headers.get('Access-Control-Allow-Credentials')
      ).toBe('true')
      // Origin é permitida
      expect(
        corsResponse.headers.get('Access-Control-Allow-Origin')
      ).toBe('https://strema.vercel.app')
    })
  })

  describe('API endpoints CORS', () => {
    it('POST /api/auth/login com origin permitida', () => {
      const request = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: 'test@example.com', password: 'pass' }),
      })

      const response = new NextResponse(
        JSON.stringify({ accessToken: 'token123' })
      )
      const corsResponse = applyCorsHeaders(request, response)

      expect(
        corsResponse.headers.get('Access-Control-Allow-Origin')
      ).toBe('http://localhost:3000')
      expect(
        corsResponse.headers.get('Access-Control-Allow-Credentials')
      ).toBe('true')
    })

    it('GET /api/products com origin permitida', () => {
      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'GET',
        headers: { origin: 'https://strema.com.br' },
      })

      const response = new NextResponse(
        JSON.stringify([
          { id: '1', name: 'Paletes' },
          { id: '2', name: 'Madeira' },
        ])
      )
      const corsResponse = applyCorsHeaders(request, response)

      expect(
        corsResponse.headers.get('Access-Control-Allow-Origin')
      ).toBe('https://strema.com.br')
    })

    it('POST /api/webhook/stripe com stripe-signature header', () => {
      const request = new NextRequest(
        'http://localhost:3000/api/webhook/stripe',
        {
          method: 'POST',
          headers: {
            'stripe-signature':
              't=1234567890,v1=abcdef123456789',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ type: 'payment_intent.succeeded' }),
        }
      )

      const response = new NextResponse(JSON.stringify({ received: true }))
      const corsResponse = applyCorsHeaders(request, response)

      // stripe-signature deve estar em Allow-Headers
      const allowedHeaders =
        corsResponse.headers.get('Access-Control-Allow-Headers') || ''
      expect(allowedHeaders).toContain('stripe-signature')
    })

    it('PUT /api/orders/:id com origin permitida', () => {
      const request = new NextRequest('http://localhost:3000/api/orders/123', {
        method: 'PUT',
        headers: {
          origin: 'https://www.strema.com.br',
          'Content-Type': 'application/json',
          Authorization: 'Bearer token123',
        },
        body: JSON.stringify({ status: 'PROCESSING' }),
      })

      const response = new NextResponse(
        JSON.stringify({ id: '123', status: 'PROCESSING' })
      )
      const corsResponse = applyCorsHeaders(request, response)

      expect(
        corsResponse.headers.get('Access-Control-Allow-Origin')
      ).toBe('https://www.strema.com.br')
      expect(
        corsResponse.headers.get('Access-Control-Allow-Methods')
      ).toContain('PUT')
    })

    it('DELETE /api/cart/items/:id com origin permitida', () => {
      const request = new NextRequest(
        'http://localhost:3000/api/cart/items/cart_item_123',
        {
          method: 'DELETE',
          headers: {
            origin: 'http://localhost:3000',
            Authorization: 'Bearer token123',
          },
        }
      )

      const response = new NextResponse(JSON.stringify({ success: true }))
      const corsResponse = applyCorsHeaders(request, response)

      expect(
        corsResponse.headers.get('Access-Control-Allow-Origin')
      ).toBe('http://localhost:3000')
      expect(
        corsResponse.headers.get('Access-Control-Allow-Methods')
      ).toContain('DELETE')
    })
  })

  describe('CORS with Authorization header', () => {
    it('Authorization header é permitido', () => {
      const request = new NextRequest('http://localhost:3000/api/auth/me', {
        method: 'GET',
        headers: {
          origin: 'https://strema.vercel.app',
          Authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
        },
      })

      const response = new NextResponse(
        JSON.stringify({ id: 'user123', email: 'test@example.com' })
      )
      const corsResponse = applyCorsHeaders(request, response)

      const allowedHeaders =
        corsResponse.headers.get('Access-Control-Allow-Headers') || ''
      expect(allowedHeaders).toContain('Authorization')
    })

    it('Authorization header em origem não permitida é rejeitado', () => {
      const request = new NextRequest('http://localhost:3000/api/auth/me', {
        method: 'GET',
        headers: {
          origin: 'https://evil.com',
          Authorization: 'Bearer token',
        },
      })

      const response = new NextResponse(JSON.stringify({ error: 'CORS' }))
      const corsResponse = applyCorsHeaders(request, response)

      expect(
        corsResponse.headers.get('Access-Control-Allow-Origin')
      ).toBeNull()
    })
  })

  describe('Complex CORS scenarios', () => {
    it('multipart form data com Authorization', () => {
      const request = new NextRequest('http://localhost:3000/api/upload', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          Authorization: 'Bearer token123',
          'Content-Type':
            'multipart/form-data; boundary=----WebKitFormBoundary',
        },
      })

      const response = new NextResponse(
        JSON.stringify({ fileId: 'file_123' })
      )
      const corsResponse = applyCorsHeaders(request, response)

      expect(
        corsResponse.headers.get('Access-Control-Allow-Origin')
      ).toBe('http://localhost:3000')
      expect(
        corsResponse.headers.get('Access-Control-Allow-Credentials')
      ).toBe('true')
    })

    it('X-Requested-With header (AJAX detection)', () => {
      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'GET',
        headers: {
          origin: 'https://strema.com.br',
          'X-Requested-With': 'XMLHttpRequest',
        },
      })

      const response = new NextResponse(JSON.stringify([]))
      const corsResponse = applyCorsHeaders(request, response)

      const allowedHeaders =
        corsResponse.headers.get('Access-Control-Allow-Headers') || ''
      expect(allowedHeaders).toContain('X-Requested-With')
    })

    it('preflight + actual request flow', () => {
      // 1. Preflight (OPTIONS)
      const preflightRequest = new NextRequest(
        'http://localhost:3000/api/orders',
        {
          method: 'OPTIONS',
          headers: {
            origin: 'https://strema.vercel.app',
            'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'content-type,authorization',
          },
        }
      )

      const preflightResponse = handleOptions(preflightRequest)
      expect(preflightResponse.status).toBe(204)
      expect(
        preflightResponse.headers.get('Access-Control-Allow-Origin')
      ).toBe('https://strema.vercel.app')

      // 2. Actual request (POST)
      const actualRequest = new NextRequest(
        'http://localhost:3000/api/orders',
        {
          method: 'POST',
          headers: {
            origin: 'https://strema.vercel.app',
            'Content-Type': 'application/json',
            Authorization: 'Bearer token',
          },
          body: JSON.stringify({
            items: [{ productId: '1', quantity: 10 }],
          }),
        }
      )

      const actualResponse = new NextResponse(
        JSON.stringify({ orderId: 'ord_123' })
      )
      const corsActual = applyCorsHeaders(actualRequest, actualResponse)

      expect(
        corsActual.headers.get('Access-Control-Allow-Origin')
      ).toBe('https://strema.vercel.app')
    })
  })

  describe('Security - CORS misconfiguration', () => {
    it('wildcard origin nunca é permitido em credenciais', () => {
      const request = new NextRequest('http://localhost:3000/api/auth', {
        method: 'GET',
        headers: { origin: 'https://any-origin.com' },
      })

      const response = new NextResponse('OK')
      const corsResponse = applyCorsHeaders(request, response)

      const origin = corsResponse.headers.get('Access-Control-Allow-Origin')
      const credentials =
        corsResponse.headers.get('Access-Control-Allow-Credentials')

      // Nunca deve ser "*" com credentials: true
      if (credentials === 'true') {
        expect(origin).not.toBe('*')
      }
    })

    it('origin bloqueado não recebe dados sensíveis', () => {
      const request = new NextRequest('http://localhost:3000/api/users/me', {
        method: 'GET',
        headers: {
          origin: 'https://attacker.example.com',
          Authorization: 'Bearer legitimate_token',
        },
      })

      const sensitiveResponse = new NextResponse(
        JSON.stringify({
          id: 'user123',
          email: 'user@example.com',
          ssn: '123-45-6789',
        })
      )

      const corsResponse = applyCorsHeaders(request, sensitiveResponse)
      expect(
        corsResponse.headers.get('Access-Control-Allow-Origin')
      ).toBeNull()
    })
  })
})
