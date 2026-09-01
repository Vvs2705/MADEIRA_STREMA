import * as React from 'react'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  description?: string
  error?: string
  iconLeft?: React.ReactNode
  iconRight?: React.ReactNode
  loading?: boolean
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type = 'text',
      label,
      description,
      error,
      iconLeft,
      iconRight,
      loading = false,
      id,
      ...props
    },
    ref
  ) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const generatedId = React.useId()
    const inputId = id ?? generatedId
    const descId = `${inputId}-desc`
    const errId = `${inputId}-err`

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="text-sm font-medium text-strema-text leading-none"
          >
            {label}
            {props.required && (
              <span className="ml-1 text-strema-error" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}

        <div className="relative">
          {iconLeft && (
            <div
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-strema-text-light"
              aria-hidden="true"
            >
              {iconLeft}
            </div>
          )}

          <input
            id={inputId}
            type={type}
            ref={ref}
            className={cn(
              'flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm text-strema-text',
              'placeholder:text-strema-text-light',
              'transition-colors duration-150',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strema-primary focus-visible:ring-offset-1',
              'disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-strema-bg',
              error
                ? 'border-strema-error focus-visible:ring-strema-error/50'
                : 'border-border hover:border-strema-primary/40',
              iconLeft && 'pl-10',
              (iconRight || error || loading) && 'pr-10',
              className
            )}
            aria-describedby={
              [description ? descId : null, error ? errId : null]
                .filter(Boolean)
                .join(' ') || undefined
            }
            aria-invalid={!!error}
            {...props}
          />

          {(error || iconRight || loading) && (
            <div
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            >
              {error ? (
                <AlertCircle className="h-4 w-4 text-strema-error" />
              ) : loading ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-strema-primary border-t-transparent" />
              ) : (
                <span className="text-strema-text-light">{iconRight}</span>
              )}
            </div>
          )}
        </div>

        {description && !error && (
          <p id={descId} className="text-xs text-strema-text-light">
            {description}
          </p>
        )}

        {error && (
          <p
            id={errId}
            className="flex items-center gap-1 text-xs text-strema-error"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>
    )
  }
)
Input.displayName = 'Input'

export { Input }
