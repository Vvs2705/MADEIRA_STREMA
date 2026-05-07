'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { LogOut, Package, ClipboardList, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { cn } from '@/lib/utils'

const NAV_LINKS = [
  { href: '/quotation', label: 'Nova Cotação', icon: Package },
  { href: '/orders', label: 'Meus Pedidos', icon: ClipboardList },
  { href: '/account', label: 'Conta', icon: User },
] as const

export function Navbar() {
  const pathname = usePathname()
  const { user, isLoggedIn, logout } = useAuth()

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        {/* Logo */}
        <Link
          href="/"
          className="flex items-center gap-2 font-bold text-lg"
          aria-label="Strema — página inicial"
        >
          <span className="text-primary">Strema</span>
        </Link>

        {/* Navegação principal */}
        {isLoggedIn && (
          <nav aria-label="Navegação principal">
            <ul className="flex items-center gap-1">
              {NAV_LINKS.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className={cn(
                      'flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                      pathname.startsWith(href)
                        ? 'bg-accent text-accent-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    )}
                    aria-current={pathname.startsWith(href) ? 'page' : undefined}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">{label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {/* Área do usuário */}
        <div className="flex items-center gap-3">
          {isLoggedIn && user ? (
            <>
              <div className="hidden items-center gap-2 sm:flex">
                {user.picture && (
                  <Image
                    src={user.picture}
                    alt={`Foto de ${user.name}`}
                    width={32}
                    height={32}
                    className="rounded-full"
                  />
                )}
                <span className="text-sm font-medium">{user.name}</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={logout}
                aria-label="Sair da conta"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="ml-1 hidden sm:inline">Sair</span>
              </Button>
            </>
          ) : (
            <Button asChild size="sm">
              <Link href="/login">Entrar com Google</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
