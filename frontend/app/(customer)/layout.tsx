'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Navbar } from '@/components/navbar'
import { useAuth } from '@/hooks/use-auth'

/**
 * Layout compartilhado pelas rotas autenticadas do cliente.
 * Redireciona para /login se não há sessão válida.
 */
export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { isLoggedIn, isLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && !isLoggedIn) {
      router.replace('/login')
    }
  }, [isLoading, isLoggedIn, router])

  // Enquanto verifica sessão, exibe loading sem flash de conteúdo
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-muted-foreground text-sm" aria-live="polite">
          Verificando sessão...
        </p>
      </div>
    )
  }

  // Não renderiza conteúdo enquanto redireciona
  if (!isLoggedIn) return null

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
    </div>
  )
}
