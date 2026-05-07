'use client'

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

// ─── Tipos ────────────────────────────────────────────────────────────────────

export type ToastVariant = 'default' | 'success' | 'destructive' | 'info'

export interface ToastData {
  id: string
  title: string
  description?: string
  variant?: ToastVariant
  /** Duração em ms. 0 = não fecha automaticamente. Default: 5000 */
  duration?: number
}

// ─── CVA ──────────────────────────────────────────────────────────────────────

const toastVariants = cva(
  [
    'group relative flex w-full items-start gap-3 overflow-hidden rounded-lg border p-4 pr-8 shadow-lg',
    'transition-all duration-300',
    'data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-5',
    'data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right-full',
  ].join(' '),
  {
    variants: {
      variant: {
        default: 'border-border bg-background text-foreground',
        success:
          'border-green-200 bg-green-50 text-green-900 dark:border-green-800 dark:bg-green-950 dark:text-green-100',
        destructive:
          'border-destructive/30 bg-destructive/10 text-destructive dark:border-destructive/50',
        info: 'border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-100',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

// ─── Componente Toast ─────────────────────────────────────────────────────────

interface ToastProps extends VariantProps<typeof toastVariants> {
  toast: ToastData
  onDismiss: (id: string) => void
}

export function Toast({ toast, onDismiss }: ToastProps) {
  const { id, title, description, variant = 'default', duration = 5000 } = toast

  // Auto-dismiss
  React.useEffect(() => {
    if (duration === 0) return

    const timer = setTimeout(() => {
      onDismiss(id)
    }, duration)

    return () => clearTimeout(timer)
  }, [id, duration, onDismiss])

  return (
    <div
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
      data-state="open"
      className={cn(toastVariants({ variant }))}
    >
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold leading-tight">{title}</p>
        {description && (
          <p className="mt-1 text-sm opacity-80 leading-snug">{description}</p>
        )}
      </div>

      <button
        type="button"
        onClick={() => onDismiss(id)}
        className={cn(
          'absolute right-2 top-2 rounded-md p-1 opacity-50',
          'transition-opacity hover:opacity-100',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
        )}
        aria-label="Fechar notificação"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}

// ─── Toaster (container) ──────────────────────────────────────────────────────

interface ToasterProps {
  toasts: ToastData[]
  onDismiss: (id: string) => void
}

export function Toaster({ toasts, onDismiss }: ToasterProps) {
  if (toasts.length === 0) return null

  return (
    <div
      aria-label="Notificações"
      className={cn(
        'fixed bottom-4 right-4 z-50',
        'flex flex-col gap-2',
        'w-full max-w-sm'
      )}
    >
      {toasts.map((t) => (
        <Toast key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  )
}
