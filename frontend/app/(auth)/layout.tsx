/**
 * Layout para rotas de autenticação (/login, /register, etc).
 * Sem Navbar — usuário ainda não está autenticado.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
