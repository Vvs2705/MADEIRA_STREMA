'use client'

import { useCallback, useEffect, useState } from 'react'

const DEMO_SESSION_KEY = 'strema_demo_session'

export interface StoredUser {
  id: string
  email: string
  name: string
  picture?: string
}

function getSessionUser(): StoredUser | null {
  if (typeof window === 'undefined') return null
  const raw = localStorage.getItem(DEMO_SESSION_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as StoredUser
  } catch {
    return null
  }
}

function saveSessionUser(user: StoredUser): void {
  localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user))
}

function clearSession(): void {
  localStorage.removeItem(DEMO_SESSION_KEY)
}

interface UseAuthReturn {
  user: StoredUser | null
  isLoading: boolean
  isLoggedIn: boolean
  loginWithEmail: (email: string) => void
  logout: () => void
}

export function useAuth(): UseAuthReturn {
  const [user, setUser] = useState<StoredUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const stored = getSessionUser()
    if (stored) setUser(stored)
    setIsLoading(false)
  }, [])

  const loginWithEmail = useCallback((email: string) => {
    const demoUser: StoredUser = {
      id: 'demo-user',
      email: email || 'demo@strema.com.br',
      name: email ? email.split('@')[0] : 'Demo',
    }
    saveSessionUser(demoUser)
    setUser(demoUser)
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setUser(null)
    window.location.href = '/login'
  }, [])

  return {
    user,
    isLoading,
    isLoggedIn: !!user,
    loginWithEmail,
    logout,
  }
}
