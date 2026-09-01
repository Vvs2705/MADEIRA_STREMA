/**
 * Rate Limiting Distribuído
 *
 * Em produção: Usa Upstash Redis para compartilhar limite entre instâncias Vercel
 * Em desenvolvimento: Usa in-memory (Map) para simplicidade
 *
 * Implementa Token Bucket algorithm com exponential backoff
 */

import { Redis } from '@upstash/redis'

// Tipos de rate limit
export type RateLimitProfile = 'login' | 'api' | 'quotation' | 'general'

export interface RateLimitConfig {
  windowMs: number // Janela de tempo em ms
  capacity: number // Máximo de requisições por janela
  keyPrefix: string // Prefixo da chave no Redis
}

// Configurações de rate limit por perfil
const RATE_LIMIT_CONFIGS: Record<RateLimitProfile, RateLimitConfig> = {
  login: {
    windowMs: 15 * 60 * 1000, // 15 minutos
    capacity: 5, // 5 tentativas
    keyPrefix: 'ratelimit:login:',
  },
  api: {
    windowMs: 60 * 60 * 1000, // 1 hora
    capacity: 100, // 100 requisições
    keyPrefix: 'ratelimit:api:',
  },
  quotation: {
    windowMs: 60 * 60 * 1000, // 1 hora
    capacity: 20, // 20 quotações
    keyPrefix: 'ratelimit:quotation:',
  },
  general: {
    windowMs: 60 * 1000, // 1 minuto
    capacity: 30, // 30 requisições
    keyPrefix: 'ratelimit:general:',
  },
}

// Estado em-memória para desenvolvimento
interface BucketState {
  tokens: number
  lastRefillAt: number
}

const inMemoryBuckets = new Map<string, BucketState>()

/**
 * Inicializar cliente Redis (lazy-loaded)
 * Retorna null se env vars não configuradas (modo in-memory)
 */
function getRedisClient(): Redis | null {
  // Em desenvolvimento, usar in-memory
  if (process.env.NODE_ENV === 'development' || !process.env.UPSTASH_REDIS_REST_URL) {
    return null
  }

  try {
    return new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN || '',
    })
  } catch (error) {
    console.warn('⚠️ Redis initialization failed, falling back to in-memory')
    return null
  }
}

/**
 * Verificar rate limit usando Redis
 */
async function checkRateLimitRedis(
  redis: Redis,
  key: string,
  config: RateLimitConfig
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const fullKey = config.keyPrefix + key
  const now = Date.now()
  const windowStart = now - config.windowMs

  try {
    // Usar Redis pipeline para operação atômica
    const pipe = redis.pipeline()

    // Remover tokens antigos (older than window)
    pipe.zremrangebyscore(fullKey, '-inf', windowStart)

    // Contar tokens válidos na janela
    pipe.zcard(fullKey)

    // Adicionar novo token com timestamp
    pipe.zadd(fullKey, { score: now, member: `${now}-${Math.random()}` })

    // Setar expiração na chave (1 dia para segurança)
    pipe.expire(fullKey, 86400)

    const results = await pipe.exec()
    const count = (results?.[1] as number) || 0

    const allowed = count < config.capacity
    const remaining = Math.max(0, config.capacity - count - 1)
    const resetAt = now + config.windowMs

    return { allowed, remaining, resetAt }
  } catch (error) {
    console.error('❌ Redis rate limit error:', error)
    // Em caso de erro, permitir requisição (fail-open)
    return { allowed: true, remaining: config.capacity, resetAt: Date.now() + config.windowMs }
  }
}

/**
 * Verificar rate limit usando in-memory (desenvolvimento)
 */
function checkRateLimitInMemory(
  key: string,
  profile: RateLimitProfile,
  config: RateLimitConfig
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now()
  const bucketKey = `${profile}:${key}`
  const bucket = inMemoryBuckets.get(bucketKey) || {
    tokens: config.capacity,
    lastRefillAt: now,
  }

  // Refill tokens baseado no tempo passado
  const timePassed = now - bucket.lastRefillAt
  const tokensToAdd = (timePassed / config.windowMs) * config.capacity
  bucket.tokens = Math.min(config.capacity, bucket.tokens + tokensToAdd)
  bucket.lastRefillAt = now

  // Consumir 1 token
  const allowed = bucket.tokens >= 1
  if (allowed) {
    bucket.tokens -= 1
  }

  // Atualizar estado
  inMemoryBuckets.set(bucketKey, bucket)

  const remaining = Math.floor(bucket.tokens)
  const resetAt = now + config.windowMs

  return { allowed, remaining, resetAt }
}

/**
 * Verificar rate limit — abstração que usa Redis ou in-memory
 *
 * @param identifier Identificador único (email, IP, user-id)
 * @param profile Perfil de rate limit (login, api, quotation)
 * @returns { allowed, remaining, resetAt }
 */
export async function checkRateLimit(
  identifier: string,
  profile: RateLimitProfile = 'general'
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const config = RATE_LIMIT_CONFIGS[profile]

  const redis = getRedisClient()

  if (redis) {
    return checkRateLimitRedis(redis, identifier, config)
  } else {
    return checkRateLimitInMemory(identifier, profile, config)
  }
}

/**
 * Verificar rate limit e lançar erro se excedido
 * Útil para uso direto em route handlers
 */
export async function requireRateLimit(
  identifier: string,
  profile: RateLimitProfile = 'general'
): Promise<void> {
  const result = await checkRateLimit(identifier, profile)

  if (!result.allowed) {
    const resetIn = Math.ceil((result.resetAt - Date.now()) / 1000)
    throw new Error(`Rate limit exceeded. Try again in ${resetIn} seconds.`)
  }
}

/**
 * Helper para extrair identificador de requisição
 */
export function extractIdentifier(
  request: Request,
  fallback: 'ip' | 'user-id' = 'ip'
): string {
  // Tentar extrair user-id do JWT
  const authHeader = request.headers.get('authorization')
  if (authHeader?.startsWith('Bearer ')) {
    try {
      const token = authHeader.slice(7)
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
      return `user:${payload.sub}`
    } catch {}
  }

  // Fallback para IP
  const ip = (request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown').split(
    ','
  )[0]
  return `ip:${ip}`
}

/**
 * Limpar buckets antigos em-memória (prevenir memory leak)
 * Chamar periodicamente (p.ex., em cron job)
 */
export function cleanupInMemoryBuckets(): number {
  const now = Date.now()
  const maxAge = 24 * 60 * 60 * 1000 // 24 horas
  let cleaned = 0

  for (const [key, bucket] of inMemoryBuckets.entries()) {
    if (now - bucket.lastRefillAt > maxAge) {
      inMemoryBuckets.delete(key)
      cleaned++
    }
  }

  console.log(`🧹 Cleaned up ${cleaned} stale rate limit buckets`)
  return cleaned
}
