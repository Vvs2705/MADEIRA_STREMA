'use client'

import { useCallback, useState } from 'react'
import type { ToastData, ToastVariant } from '@/components/ui/toast'

// Contador global para IDs únicos — evita colisão entre mounts
let toastCounter = 0

function generateId(): string {
  toastCounter += 1
  return `toast-${toastCounter}`
}

// ─── Tipos públicos ───────────────────────────────────────────────────────────

export interface ToastOptions {
  title: string
  description?: string
  variant?: ToastVariant
  /** Duração em ms. 0 = não fecha automaticamente. Default: 5000 */
  duration?: number
}

export interface UseToastReturn {
  toasts: ToastData[]
  toast: (options: ToastOptions) => void
  success: (title: string, description?: string) => void
  error: (title: string, description?: string) => void
  info: (title: string, description?: string) => void
  dismiss: (id: string) => void
  dismissAll: () => void
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

const MAX_TOASTS = 5

export function useToast(): UseToastReturn {
  const [toasts, setToasts] = useState<ToastData[]>([])

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const dismissAll = useCallback(() => {
    setToasts([])
  }, [])

  const toast = useCallback((options: ToastOptions) => {
    const newToast: ToastData = {
      id: generateId(),
      variant: 'default',
      duration: 5000,
      ...options,
    }

    setToasts((prev) => {
      // Limita fila para evitar pilha infinita em loops de erro
      const next = [...prev, newToast]
      return next.length > MAX_TOASTS ? next.slice(next.length - MAX_TOASTS) : next
    })
  }, [])

  const success = useCallback(
    (title: string, description?: string) => {
      toast({ title, description, variant: 'success' })
    },
    [toast]
  )

  const error = useCallback(
    (title: string, description?: string) => {
      toast({ title, description, variant: 'destructive', duration: 7000 })
    },
    [toast]
  )

  const info = useCallback(
    (title: string, description?: string) => {
      toast({ title, description, variant: 'info' })
    },
    [toast]
  )

  return { toasts, toast, success, error, info, dismiss, dismissAll }
}
