'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { type CredentialResponse, GoogleLogin } from '@react-oauth/google'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/use-auth'

export default function LoginPage() {
  const { isLoggedIn, isLoading, loginWithGoogle } = useAuth()
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)

  // Redireciona se já autenticado
  useEffect(() => {
    if (!isLoading && isLoggedIn) {
      router.replace('/quotation')
    }
  }, [isLoading, isLoggedIn, router])

  async function handleSuccess(credentialResponse: CredentialResponse) {
    const credential = credentialResponse.credential
    if (!credential) {
      setError('Credencial inválida. Tente novamente.')
      return
    }

    setIsPending(true)
    setError(null)

    try {
      await loginWithGoogle(credential)
      router.replace('/quotation')
    } catch {
      setError('Falha ao autenticar. Verifique sua conexão e tente novamente.')
    } finally {
      setIsPending(false)
    }
  }

  function handleError() {
    setError('Login cancelado ou falhou. Tente novamente.')
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40">
        <p className="text-muted-foreground text-sm">Carregando...</p>
      </div>
    )
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-bold tracking-tight">
            Strema
          </CardTitle>
          <CardDescription className="mt-1">
            Plataforma de cotação e compra de paletes
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col items-center gap-4">
          <p className="text-sm text-muted-foreground">
            Entre com sua conta Google para continuar
          </p>

          {/* GoogleLogin renderiza o botão oficial do Google */}
          <div aria-busy={isPending}>
            <GoogleLogin
              onSuccess={handleSuccess}
              onError={handleError}
              useOneTap={false}
              locale="pt-BR"
              text="signin_with"
              shape="rectangular"
              size="large"
              width="320"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-sm text-destructive text-center"
            >
              {error}
            </p>
          )}

          <p className="mt-2 text-center text-xs text-muted-foreground">
            Ao entrar, você concorda com os{' '}
            <a
              href="/termos"
              className="underline underline-offset-4 hover:text-foreground"
            >
              termos de uso
            </a>{' '}
            da Strema.
          </p>
        </CardContent>
      </Card>
    </main>
  )
}
