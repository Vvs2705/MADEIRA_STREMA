/**
 * tests/api/rate-limit.test.ts
 *
 * Testes de integração: Rate Limiting Distribuído
 *
 * Cobertura:
 * - Login rate limit: 5 tentativas em 15 min, 6ª falha com 429
 * - Rate limit reset após janela de tempo
 * - Diferentes identificadores (IP) têm buckets separados
 * - In-memory bucket token refill funciona corretamente
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { checkRateLimit, extractIdentifier, cleanupInMemoryBuckets } from '@/lib/rate-limit'
import type { RateLimitProfile } from '@/lib/rate-limit'

describe('Rate Limiting - checkRateLimit()', () => {
  beforeEach(() => {
    // Limpar buckets antes de cada teste
    cleanupInMemoryBuckets()
    // Usar in-memory (NODE_ENV=development)
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  describe('Login profile (5/15min)', () => {
    it('permite primeiras 5 tentativas de login', async () => {
      const identifier = 'ip:192.168.1.1'

      for (let i = 1; i <= 5; i++) {
        const result = await checkRateLimit(identifier, 'login')
        expect(result.allowed).toBe(true)
        expect(result.remaining).toBe(5 - i)
      }
    })

    it('rejeita 6ª tentativa de login com status 429', async () => {
      const identifier = 'ip:192.168.1.1'

      // Gastar 5 tokens
      for (let i = 0; i < 5; i++) {
        await checkRateLimit(identifier, 'login')
      }

      // 6ª tentativa falha
      const result = await checkRateLimit(identifier, 'login')
      expect(result.allowed).toBe(false)
      expect(result.remaining).toBe(0)
    })

    it('different IPs têm buckets separados', async () => {
      const ip1 = 'ip:192.168.1.1'
      const ip2 = 'ip:192.168.1.2'

      // Gastar 5 tokens no IP1
      for (let i = 0; i < 5; i++) {
        await checkRateLimit(ip1, 'login')
      }

      // IP1 deve estar limite, IP2 deve ter permissão
      const result1 = await checkRateLimit(ip1, 'login')
      const result2 = await checkRateLimit(ip2, 'login')

      expect(result1.allowed).toBe(false)
      expect(result2.allowed).toBe(true)
    })

    it('remaining conta corretamente', async () => {
      const identifier = 'ip:192.168.1.3'

      const r1 = await checkRateLimit(identifier, 'login')
      expect(r1.remaining).toBe(4) // 5 - 1

      const r2 = await checkRateLimit(identifier, 'login')
      expect(r2.remaining).toBe(3) // 5 - 2

      const r3 = await checkRateLimit(identifier, 'login')
      expect(r3.remaining).toBe(2) // 5 - 3
    })

    it('resetAt é 15 minutos no futuro', async () => {
      const identifier = 'ip:192.168.1.4'
      const before = Date.now()

      const result = await checkRateLimit(identifier, 'login')
      const after = Date.now()

      const windowMs = 15 * 60 * 1000
      // resetAt deve estar entre (now + window) e (now + window + delta)
      expect(result.resetAt).toBeGreaterThanOrEqual(before + windowMs)
      expect(result.resetAt).toBeLessThanOrEqual(after + windowMs + 100) // +100ms de tolerância
    })
  })

  describe('API profile (100/1h)', () => {
    it('permite 100 requisições de API por hora', async () => {
      const identifier = 'user:user123'
      let lastRemaining = 99

      for (let i = 0; i < 100; i++) {
        const result = await checkRateLimit(identifier, 'api')
        expect(result.allowed).toBe(true)
        lastRemaining = result.remaining
      }

      expect(lastRemaining).toBe(0)
    })

    it('rejeita 101ª requisição de API', async () => {
      const identifier = 'user:user456'

      // Gastar 100 tokens
      for (let i = 0; i < 100; i++) {
        await checkRateLimit(identifier, 'api')
      }

      // 101ª falha
      const result = await checkRateLimit(identifier, 'api')
      expect(result.allowed).toBe(false)
    })
  })

  describe('Quotation profile (20/1h)', () => {
    it('permite 20 quotações por hora', async () => {
      const identifier = 'user:quotation_user'

      for (let i = 0; i < 20; i++) {
        const result = await checkRateLimit(identifier, 'quotation')
        expect(result.allowed).toBe(true)
      }

      // 21ª é rejeitada
      const result = await checkRateLimit(identifier, 'quotation')
      expect(result.allowed).toBe(false)
    })
  })

  describe('General profile (30/1min)', () => {
    it('permite 30 requisições por minuto', async () => {
      const identifier = 'ip:10.0.0.1'

      for (let i = 0; i < 30; i++) {
        const result = await checkRateLimit(identifier, 'general')
        expect(result.allowed).toBe(true)
      }

      const result = await checkRateLimit(identifier, 'general')
      expect(result.allowed).toBe(false)
    })
  })

  describe('In-memory token bucket refill', () => {
    it('refill funciona quando tempo passa', async () => {
      const identifier = 'ip:time_test'
      const loginConfig = { windowMs: 15 * 60 * 1000, capacity: 5 }

      // Gastar todos os 5 tokens
      for (let i = 0; i < 5; i++) {
        await checkRateLimit(identifier, 'login')
      }

      let result = await checkRateLimit(identifier, 'login')
      expect(result.allowed).toBe(false)

      // Simular passagem de tempo (avanço o relógio)
      vi.useFakeTimers()
      const now = Date.now()
      vi.setSystemTime(now + loginConfig.windowMs + 1)

      result = await checkRateLimit(identifier, 'login')
      expect(result.allowed).toBe(true) // Tokens reabastecidos

      vi.useRealTimers()
    })

    it('refill parcial — metade do tempo = metade dos tokens', async () => {
      const identifier = 'ip:partial_refill'

      // Gastar todos 5
      for (let i = 0; i < 5; i++) {
        await checkRateLimit(identifier, 'login')
      }

      // Avançar 7.5 minutos (metade de 15 min)
      vi.useFakeTimers()
      const now = Date.now()
      const halfWindow = (15 * 60 * 1000) / 2
      vi.setSystemTime(now + halfWindow)

      // Deve ter ~2-3 tokens (arredonda para baixo)
      const result = await checkRateLimit(identifier, 'login')
      expect(result.allowed).toBe(true)
      expect(result.remaining).toBeLessThanOrEqual(2)

      vi.useRealTimers()
    })
  })

  describe('Edge cases', () => {
    it('empty identifier é tratado corretamente', async () => {
      const result = await checkRateLimit('', 'login')
      // Deve aceitar a primeira requisição mesmo com identifier vazio
      expect(result.allowed).toBe(true)
    })

    it('múltiplos profiles não interferem', async () => {
      const identifier = 'ip:multi_profile'

      // Login: 5 tentativas
      for (let i = 0; i < 5; i++) {
        await checkRateLimit(identifier, 'login')
      }

      // Login deve estar no limite
      let result = await checkRateLimit(identifier, 'login')
      expect(result.allowed).toBe(false)

      // API: deve ainda ter capacidade (100) — profiles separados por keyPrefix
      const apiResult = await checkRateLimit(identifier, 'api')
      expect(apiResult.allowed).toBe(true)
      expect(apiResult.remaining).toBe(99)
    })

    it('cleanup remove buckets antigos', async () => {
      const identifier = 'ip:cleanup_test'
      await checkRateLimit(identifier, 'login')

      // Simular 25 horas passadas
      vi.useFakeTimers()
      const now = Date.now()
      vi.setSystemTime(now + 25 * 60 * 60 * 1000)

      const cleaned = cleanupInMemoryBuckets()
      expect(cleaned).toBeGreaterThan(0)

      vi.useRealTimers()
    })
  })
})

describe('extractIdentifier()', () => {
  it('extrai user-id do JWT Authorization header', () => {
    const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEyMyJ9.invalid'
    const request = new Request('http://localhost:3000/api/test', {
      headers: { authorization: `Bearer ${token}` },
    })

    const identifier = extractIdentifier(request, 'ip')
    expect(identifier).toBe('user:user-123')
  })

  it('fallback para IP quando JWT inválido', () => {
    const request = new Request('http://localhost:3000/api/test', {
      headers: {
        authorization: 'Bearer invalid',
        'x-forwarded-for': '192.168.1.100',
      },
    })

    const identifier = extractIdentifier(request, 'ip')
    expect(identifier).toContain('ip:')
  })

  it('usa x-forwarded-for para extrair IP', () => {
    const request = new Request('http://localhost:3000/api/test', {
      headers: { 'x-forwarded-for': '203.0.113.45, 198.51.100.1' },
    })

    const identifier = extractIdentifier(request, 'ip')
    // Deve extrair o primeiro IP da lista
    expect(identifier).toContain('203.0.113.45')
  })

  it('fallback para x-real-ip quando x-forwarded-for ausente', () => {
    const request = new Request('http://localhost:3000/api/test', {
      headers: { 'x-real-ip': '10.0.0.50' },
    })

    const identifier = extractIdentifier(request, 'ip')
    expect(identifier).toContain('10.0.0.50')
  })

  it('default para unknown quando nenhum IP disponível', () => {
    const request = new Request('http://localhost:3000/api/test')
    const identifier = extractIdentifier(request, 'ip')
    expect(identifier).toBe('ip:unknown')
  })
})
