/**
 * Auth utilities para gerenciamento de token JWT no cliente.
 *
 * Nota: localStorage não está disponível em Server Components.
 * Use essas funções apenas em contexto 'use client'.
 */

const TOKEN_KEY = 'strema_access_token'
const USER_KEY = 'strema_user'

export interface StoredUser {
  id: string
  email: string
  name: string
  picture?: string
}

// --- Payload decodificado manualmente (sem dependência jwt-decode) ---
interface JwtPayload {
  exp: number
  sub: string
  email: string
  name: string
}

function decodeJwt(token: string): JwtPayload | null {
  try {
    const [, payloadB64] = token.split('.')
    if (!payloadB64) return null

    // Padding Base64url → Base64
    const padded = payloadB64.replace(/-/g, '+').replace(/_/g, '/').padEnd(
      payloadB64.length + ((4 - (payloadB64.length % 4)) % 4),
      '='
    )

    return JSON.parse(atob(padded)) as JwtPayload
  } catch {
    return null
  }
}

export function storeToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function removeToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

export function isTokenValid(token: string): boolean {
  const decoded = decodeJwt(token)
  if (!decoded) return false
  // exp é Unix timestamp em segundos
  return decoded.exp * 1000 > Date.now()
}

export function storeUser(user: StoredUser): void {
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function getStoredUser(): StoredUser | null {
  const raw = localStorage.getItem(USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as StoredUser
  } catch {
    return null
  }
}

export function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

/** Retorna true se existe token válido no storage. */
export function isAuthenticated(): boolean {
  const token = getToken()
  if (!token) return false
  return isTokenValid(token)
}
