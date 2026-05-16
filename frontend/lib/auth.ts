/**
 * Auth utilities — modo demonstração.
 * Sessão armazenada em localStorage sem JWT real.
 */

const DEMO_SESSION_KEY = 'strema_demo_session'

// Mantidos para compatibilidade com api-client (sem quebrar interceptors)
const TOKEN_KEY = 'strema_access_token'

export interface StoredUser {
  id: string
  email: string
  name: string
  picture?: string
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

// Em modo demo, sempre retorna válido se há token
export function isTokenValid(_token: string): boolean {
  return true
}

export function storeUser(user: StoredUser): void {
  localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user))
}

export function getStoredUser(): StoredUser | null {
  if (typeof window === 'undefined') return null
  const raw = localStorage.getItem(DEMO_SESSION_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as StoredUser
  } catch {
    return null
  }
}

export function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(DEMO_SESSION_KEY)
}

/** Retorna true se há sessão demo ativa. */
export function isAuthenticated(): boolean {
  if (typeof window === 'undefined') return false
  return localStorage.getItem(DEMO_SESSION_KEY) !== null
}
