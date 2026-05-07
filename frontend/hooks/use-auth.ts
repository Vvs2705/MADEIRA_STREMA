'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  clearAuth,
  getStoredUser,
  getToken,
  isAuthenticated,
  storeToken,
  storeUser,
  type StoredUser,
} from '@/lib/auth'
import { post } from '@/lib/api-client'

interface GoogleAuthResponse {
  access_token: string
  user: StoredUser
}

interface UseAuthReturn {
  user: StoredUser | null
  isLoading: boolean
  isLoggedIn: boolean
  loginWithGoogle: (credential: string) => Promise<void>
  logout: () => void
}

export function useAuth(): UseAuthReturn {
  const [user, setUser] = useState<StoredUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Restaura sessão do localStorage na montagem
  useEffect(() => {
    if (isAuthenticated()) {
      setUser(getStoredUser())
    }
    setIsLoading(false)
  }, [])

  const loginWithGoogle = useCallback(async (credential: string) => {
    setIsLoading(true)
    try {
      const response = await post<GoogleAuthResponse>('/api/auth/google', {
        credential,
      })

      storeToken(response.access_token)
      storeUser(response.user)
      setUser(response.user)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const logout = useCallback(() => {
    clearAuth()
    setUser(null)
    // Redireciona para login — window sempre disponível em client component
    window.location.href = '/login'
  }, [])

  return {
    user,
    isLoading,
    isLoggedIn: !!user && !!getToken(),
    loginWithGoogle,
    logout,
  }
}
