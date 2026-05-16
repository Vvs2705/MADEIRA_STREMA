import { redirect } from 'next/navigation'

/**
 * Rota raiz do grupo (customer).
 * Redireciona para /quotation — página inicial do fluxo do cliente.
 * O CustomerLayout já protege a rota e redireciona para /login se não autenticado.
 */
export default function CustomerRootPage() {
  redirect('/quotation')
}
