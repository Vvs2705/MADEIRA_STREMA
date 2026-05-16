import { redirect } from 'next/navigation'

/**
 * Rota raiz do grupo (admin).
 * Redireciona para /dashboard — página inicial do painel administrativo.
 * O AdminLayout já protege a rota e redireciona para /login se não autenticado.
 */
export default function AdminRootPage() {
  redirect('/dashboard')
}
