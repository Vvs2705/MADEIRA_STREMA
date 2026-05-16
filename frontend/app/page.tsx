import { redirect } from 'next/navigation'

/**
 * Rota raiz da aplicação.
 * Redireciona imediatamente para /login — o layout de (auth) e (customer)
 * trata o estado de sessão e envia o usuário para o destino correto.
 */
export default function RootPage() {
  redirect('/login')
}
