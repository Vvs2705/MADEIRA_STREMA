/**
 * Validação de variáveis de ambiente — Strema
 *
 * Falha EARLY (no startup) se qualquer variável obrigatória estiver ausente.
 * Nunca expõe valores de secrets em mensagens de erro.
 */

import { z } from 'zod'

// ---------------------------------------------------------------------------
// Schema de validação
// ---------------------------------------------------------------------------

const envSchema = z.object({
  // Database
  DATABASE_URL: z
    .string()
    .min(1)
    .refine(
      (val) => val.startsWith('postgresql://') || val.startsWith('file:'),
      { message: 'DATABASE_URL deve ser uma URL PostgreSQL (postgresql://) ou SQLite (file:)' },
    ),

  // JWT
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET deve ter no mínimo 32 caracteres'),

  REFRESH_SECRET: z
    .string()
    .min(32, 'REFRESH_SECRET deve ter no mínimo 32 caracteres'),

  // Encriptação AES-256 — chave de 32 bytes em hex (64 chars)
  ENCRYPTION_KEY: z
    .string()
    .length(64, 'ENCRYPTION_KEY deve ter exatamente 64 caracteres hex (256 bits)'),

  // Stripe
  STRIPE_SECRET_KEY: z
    .string()
    .min(1)
    .refine(
      (val) => val.startsWith('sk_test_') || val.startsWith('sk_live_'),
      { message: 'STRIPE_SECRET_KEY deve começar com sk_test_ ou sk_live_' },
    ),

  STRIPE_WEBHOOK_SECRET: z
    .string()
    .min(1)
    .startsWith('whsec_', { message: 'STRIPE_WEBHOOK_SECRET deve começar com whsec_' }),

  // Runtime
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),

  // Opcional (necessário em produção)
  NEXTAUTH_URL: z.string().url().optional(),
  FRONTEND_URL: z.string().url().optional(),
})

// ---------------------------------------------------------------------------
// Validação — falha early com mensagem clara (sem expor valores)
// ---------------------------------------------------------------------------

function validateEnv() {
  const result = envSchema.safeParse(process.env)

  if (!result.success) {
    const missing = result.error.issues.map((issue) => {
      const path = issue.path.join('.')
      return `  - ${path}: ${issue.message}`
    })

    throw new Error(
      `[env] Variáveis de ambiente inválidas ou ausentes:\n${missing.join('\n')}\n` +
        `Verifique seu arquivo .env.local`,
    )
  }

  return result.data
}

// ---------------------------------------------------------------------------
// Export — chamado uma vez no startup, cached pelo Node module system
// ---------------------------------------------------------------------------

export const env = validateEnv()

// Tipagem para uso em toda a aplicação
export type Env = z.infer<typeof envSchema>
