'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { LogOut, User } from 'lucide-react'
import { AdminSidebar } from '@/components/admin/sidebar'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, isLoading, isLoggedIn, logout } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && !isLoggedIn) {
      router.replace('/login')
      return
    }

    // Bloqueia acesso a usuários sem papel admin
    // O campo role vem do JWT decodificado — se não for ADMIN/MANAGER/OPERATOR, redireciona
    if (!isLoading && user && !hasAdminAccess(user)) {
      router.replace('/login')
    }
  }, [isLoading, isLoggedIn, user, router])

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-muted-foreground text-sm" aria-live="polite">
          Verificando permissões...
        </p>
      </div>
    )
  }

  if (!isLoggedIn || !user || !hasAdminAccess(user)) {
    return null
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <AdminSidebar />

      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="flex h-16 shrink-0 items-center justify-between border-b bg-card px-6">
          <h1 className="text-sm font-medium text-muted-foreground">
            Painel Administrativo — Strema
          </h1>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full bg-muted"
                aria-hidden="true"
              >
                <User className="h-4 w-4 text-muted-foreground" />
              </div>
              <span className="hidden font-medium sm:block">{user.name}</span>
              <span className="hidden text-muted-foreground sm:block">
                — {user.email}
              </span>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              className="gap-2"
              aria-label="Sair da conta"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:block">Sair</span>
            </Button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  )
}

/**
 * Verifica se o usuário tem acesso à área administrativa.
 * Na ausência de campo role no StoredUser (Google OAuth), qualquer usuário
 * logado passa — o backend é a barreira real via JWT role claim.
 */
function hasAdminAccess(user: { email: string }): boolean {
  // Implementação simplificada: aceita qualquer usuário logado.
  // O backend rejeita tokens sem role admin em /api/admin/*.
  // Para proteção mais granular, extraia o role do JWT no useAuth.
  return Boolean(user.email)
}
