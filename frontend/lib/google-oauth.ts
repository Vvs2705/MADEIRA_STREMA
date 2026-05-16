'use client'

/**
 * Wrapper sobre @react-oauth/google.
 *
 * Separa a lógica de autenticação Google do componente de UI para
 * facilitar testes e reutilização.
 */

import { useGoogleLogin, type TokenResponse } from '@react-oauth/google'
import { useCallback } from 'react'
import { get } from './api-client'

interface GoogleUserInfo {
  sub: string
  email: string
  name: string
  picture?: string
}

/**
 * Retorna o userinfo do Google a partir do access_token OAuth.
 * Usado como alternativa ao fluxo credential/id_token.
 */
async function fetchGoogleUserInfo(
  accessToken: string
): Promise<GoogleUserInfo> {
  return get<GoogleUserInfo>(
    'https://www.googleapis.com/oauth2/v3/userinfo',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      baseURL: '',
    }
  )
}

export interface UseGoogleOAuthOptions {
  /** Chamado com o access_token após login bem-sucedido no Google */
  onSuccess: (accessToken: string) => Promise<void>
  /** Chamado quando o login falha ou é cancelado */
  onError?: (error?: string) => void
}

export interface UseGoogleOAuthReturn {
  login: () => void
  fetchUserInfo: (accessToken: string) => Promise<GoogleUserInfo>
}

/**
 * Hook para iniciar o fluxo de login com Google.
 *
 * Retorna `login()` para acionar o popup OAuth e `fetchUserInfo()`
 * para obter dados do usuário a partir do access_token.
 */
export function useGoogleOAuth({
  onSuccess,
  onError,
}: UseGoogleOAuthOptions): UseGoogleOAuthReturn {
  const login = useGoogleLogin({
    onSuccess: async (tokenResponse: TokenResponse) => {
      await onSuccess(tokenResponse.access_token)
    },
    onError: (errorResponse) => {
      onError?.(errorResponse.error_description ?? 'Falha no login com Google')
    },
  })

  const fetchUserInfo = useCallback(fetchGoogleUserInfo, [])

  return { login, fetchUserInfo }
}
