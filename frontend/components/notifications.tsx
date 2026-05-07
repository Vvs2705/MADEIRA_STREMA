'use client'

/**
 * Sistema de notificações toast da aplicação Strema.
 *
 * Uso:
 *   1. <NotificationsProvider> envolve o layout (já feito em providers.tsx)
 *   2. useNotifications() em qualquer componente cliente dispara toasts
 *
 * Variantes disponíveis:
 *   success  → cotação criada, pagamento confirmado, entrega atualizada
 *   destructive → erros de operação
 *   info     → rastreamento disponível, lembretes
 *   default  → mensagens genéricas
 */

import * as React from 'react'
import { Toaster } from '@/components/ui/toast'
import { useToast, type ToastOptions, type UseToastReturn } from '@/hooks/use-toast'

// ─── Contexto ─────────────────────────────────────────────────────────────────

const NotificationsContext = React.createContext<UseToastReturn | null>(null)

// ─── Provider ─────────────────────────────────────────────────────────────────

interface NotificationsProviderProps {
  children: React.ReactNode
}

export function NotificationsProvider({ children }: NotificationsProviderProps) {
  const toastApi = useToast()

  return (
    <NotificationsContext.Provider value={toastApi}>
      {children}
      <Toaster toasts={toastApi.toasts} onDismiss={toastApi.dismiss} />
    </NotificationsContext.Provider>
  )
}

// ─── Hook público ─────────────────────────────────────────────────────────────

export function useNotifications(): UseToastReturn {
  const ctx = React.useContext(NotificationsContext)
  if (!ctx) {
    throw new Error('useNotifications deve ser usado dentro de <NotificationsProvider>')
  }
  return ctx
}

// ─── Helpers de domínio (mensagens padronizadas) ──────────────────────────────

/**
 * Notificações de negócio pré-definidas.
 * Mantém mensagens consistentes em toda a aplicação.
 */
export const notify = {
  quotationCreated(id: string, valorFormatado: string) {
    return {
      title: 'Cotacao criada com sucesso',
      description: `Cotacao #${id.slice(0, 8)} — ${valorFormatado}`,
      variant: 'success',
    } satisfies ToastOptions
  },

  quotationApproved(id: string) {
    return {
      title: 'Cotacao aprovada',
      description: `Cotacao #${id.slice(0, 8)} aprovada. Prossiga com o pagamento.`,
      variant: 'success',
    } satisfies ToastOptions
  },

  paymentProcessed(orderId: string) {
    return {
      title: 'Pagamento processado',
      description: `Pedido #${orderId.slice(0, 8)} confirmado. Iniciaremos a producao.`,
      variant: 'success',
    } satisfies ToastOptions
  },

  deliveryUpdated(trackingCode: string) {
    return {
      title: 'Entrega atualizada',
      description: `Rastreamento: ${trackingCode}`,
      variant: 'info',
    } satisfies ToastOptions
  },

  operationError(detail?: string) {
    return {
      title: 'Erro na operacao',
      description: detail ?? 'Tente novamente ou entre em contato com o suporte.',
      variant: 'destructive',
      duration: 7000,
    } satisfies ToastOptions
  },

  networkError() {
    return {
      title: 'Falha de conexao',
      description: 'Verifique sua internet e tente novamente.',
      variant: 'destructive',
      duration: 7000,
    } satisfies ToastOptions
  },
} as const
