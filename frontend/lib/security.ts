/**
 * Utilitários de Segurança — Strema
 *
 * Responsabilidades:
 * - Hashing de senhas (bcrypt)
 * - Geração e verificação de JWT (access + refresh)
 * - Encriptação AES-256 para dados sensíveis em repouso
 * - Sanitização de inputs (XSS, trim, normalização)
 *
 * NUNCA logar tokens, senhas ou dados pessoais aqui.
 */

import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import jwt from 'jsonwebtoken'
import { env } from '@/lib/env'
import type { UserRole } from '@prisma/client'

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------

const BCRYPT_ROUNDS = 10
const ACCESS_TOKEN_TTL = '1h'
const REFRESH_TOKEN_TTL = '30d'
const AES_ALGORITHM = 'aes-256-cbc'
const AES_IV_LENGTH = 16

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export interface JWTPayload {
  sub: string   // userId
  role: UserRole
  exp?: number
  iat?: number
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
}

// ---------------------------------------------------------------------------
// Hashing de senha
// ---------------------------------------------------------------------------

/**
 * Gera hash bcrypt para uma senha em plain text.
 * Sempre usar antes de persistir no banco.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS)
}

/**
 * Compara senha plain text com hash armazenado.
 * Retorna false em caso de erro (não lança exceção).
 */
export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  try {
    return await bcrypt.compare(password, hash)
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// JWT
// ---------------------------------------------------------------------------

/**
 * Gera par de tokens (access + refresh) para um usuário autenticado.
 */
export function generateJWT(userId: string, role: UserRole): TokenPair {
  const payload: Omit<JWTPayload, 'exp' | 'iat'> = { sub: userId, role }

  const accessToken = jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_TTL,
  })

  const refreshToken = jwt.sign(payload, env.REFRESH_SECRET, {
    expiresIn: REFRESH_TOKEN_TTL,
  })

  return { accessToken, refreshToken }
}

/**
 * Verifica e decodifica um access token.
 * Lança jwt.JsonWebTokenError em caso de token inválido/expirado.
 */
export function verifyAccessToken(token: string): JWTPayload {
  return jwt.verify(token, env.JWT_SECRET) as JWTPayload
}

/**
 * Verifica e decodifica um refresh token.
 * Lança jwt.JsonWebTokenError em caso de token inválido/expirado.
 */
export function verifyRefreshToken(token: string): JWTPayload {
  return jwt.verify(token, env.REFRESH_SECRET) as JWTPayload
}

// ---------------------------------------------------------------------------
// Refresh token opaco (para armazenar no banco)
// ---------------------------------------------------------------------------

/**
 * Gera um refresh token opaco criptograficamente seguro (128 bytes → hex).
 * Deve ser armazenado como hash bcrypt na tabela Session.
 */
export function generateRefreshToken(): string {
  return crypto.randomBytes(128).toString('hex')
}

/**
 * Gera hash do refresh token opaco para armazenar no banco.
 * O token bruto vai para o cliente via cookie HttpOnly.
 */
export async function hashRefreshToken(token: string): Promise<string> {
  return bcrypt.hash(token, BCRYPT_ROUNDS)
}

/**
 * Compara refresh token bruto com hash armazenado.
 */
export async function verifyRefreshTokenHash(
  token: string,
  hash: string,
): Promise<boolean> {
  try {
    return await bcrypt.compare(token, hash)
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// Encriptação AES-256-CBC (para dados sensíveis em repouso)
// ---------------------------------------------------------------------------

/**
 * Encripta uma string usando AES-256-CBC.
 * Retorna `iv:encryptedData` em hex.
 */
export function encryptSensitive(data: string): string {
  const key = Buffer.from(env.ENCRYPTION_KEY, 'hex')
  const iv = crypto.randomBytes(AES_IV_LENGTH)
  const cipher = crypto.createCipheriv(AES_ALGORITHM, key, iv)

  const encrypted = Buffer.concat([
    cipher.update(data, 'utf8'),
    cipher.final(),
  ])

  return `${iv.toString('hex')}:${encrypted.toString('hex')}`
}

/**
 * Decripta uma string encriptada com encryptSensitive.
 * Lança Error em caso de dado corrompido.
 */
export function decryptSensitive(encryptedData: string): string {
  const key = Buffer.from(env.ENCRYPTION_KEY, 'hex')
  const [ivHex, dataHex] = encryptedData.split(':')

  if (!ivHex || !dataHex) {
    throw new Error('Formato de dado encriptado inválido')
  }

  const iv = Buffer.from(ivHex, 'hex')
  const encrypted = Buffer.from(dataHex, 'hex')
  const decipher = crypto.createDecipheriv(AES_ALGORITHM, key, iv)

  return Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]).toString('utf8')
}

// ---------------------------------------------------------------------------
// Sanitização de inputs
// ---------------------------------------------------------------------------

/**
 * Remove tags HTML, normaliza espaços e aplica trim.
 * Usar em qualquer input de texto livre do usuário.
 */
export function sanitizeInput(input: string): string {
  return input
    .replace(/<[^>]*>/g, '')          // remove tags HTML
    .replace(/&[a-z]+;/gi, ' ')       // remove HTML entities
    .replace(/[<>'"]/g, '')           // remove chars perigosos residuais
    .replace(/\s+/g, ' ')             // normaliza whitespace
    .trim()
}

/**
 * Normaliza e valida email: lowercase + trim.
 * Lança Error se formato inválido.
 */
export function sanitizeEmail(email: string): string {
  const normalized = email.toLowerCase().trim()
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  if (!normalized || !emailRegex.test(normalized)) {
    throw new Error('Formato de email inválido')
  }

  return normalized
}

/**
 * Gera número de pedido no formato ORD-YYYYMMDD-XXXXX.
 */
export function generateOrderNumber(): string {
  const now = new Date()
  const date = now.toISOString().slice(0, 10).replace(/-/g, '')
  const random = Math.floor(10000 + Math.random() * 90000).toString()
  return `ORD-${date}-${random}`
}

/**
 * Extrai IP real do request, considerando proxies (Vercel/Railway).
 */
export function extractClientIp(
  forwardedFor: string | null | undefined,
  remoteAddress: string | null | undefined,
): string {
  if (forwardedFor) {
    return forwardedFor.split(',')[0].trim()
  }
  return remoteAddress ?? 'unknown'
}
