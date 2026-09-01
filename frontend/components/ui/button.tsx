import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]',
  {
    variants: {
      variant: {
        /* Strema verde escuro — CTA principal */
        default:
          'bg-strema-primary text-white hover:bg-[#3a6a1e] shadow-sm',
        /* Verde vibrante — ações secundárias */
        secondary:
          'bg-strema-secondary text-white hover:bg-[#4e9424] shadow-sm',
        /* Madeira — contraste elegante */
        wood:
          'bg-strema-wood-dark text-white hover:bg-[#7a6040] shadow-sm',
        /* Outline com borda verde */
        outline:
          'border-2 border-strema-primary text-strema-primary bg-transparent hover:bg-strema-primary hover:text-white',
        /* Ghost para navegação */
        ghost:
          'text-strema-text hover:bg-strema-primary/10 hover:text-strema-primary',
        /* Destructive */
        destructive:
          'bg-strema-error text-white hover:bg-[#c41e1e] shadow-sm',
        /* Link */
        link:
          'text-strema-primary underline-offset-4 hover:underline p-0 h-auto',
      },
      size: {
        sm: 'h-8 rounded-md px-3 text-xs',
        default: 'h-10 px-4 py-2',
        lg: 'h-12 rounded-md px-8 text-base',
        xl: 'h-14 rounded-lg px-10 text-lg font-semibold',
        icon: 'h-10 w-10',
        'icon-sm': 'h-8 w-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
  fullWidth?: boolean
  iconLeft?: React.ReactNode
  iconRight?: React.ReactNode
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      fullWidth = false,
      iconLeft,
      iconRight,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    const Comp = asChild ? Slot : 'button'

    // When asChild=true, Slot needs a single real element as its child (not a
    // Fragment). iconLeft/iconRight/loading are not meaningful in asChild mode,
    // so we render children directly to prevent the
    // "Invalid prop className supplied to React.Fragment" warning.
    if (asChild) {
      return (
        <Comp
          className={cn(
            buttonVariants({ variant, size, className }),
            fullWidth && 'w-full'
          )}
          ref={ref}
          disabled={disabled}
          {...props}
        >
          {children}
        </Comp>
      )
    }

    return (
      <Comp
        className={cn(
          buttonVariants({ variant, size, className }),
          fullWidth && 'w-full',
          loading && 'cursor-not-allowed opacity-70'
        )}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            {children}
          </>
        ) : (
          <>
            {iconLeft && (
              <span className="mr-2 inline-flex shrink-0" aria-hidden="true">
                {iconLeft}
              </span>
            )}
            {children}
            {iconRight && (
              <span className="ml-2 inline-flex shrink-0" aria-hidden="true">
                {iconRight}
              </span>
            )}
          </>
        )}
      </Comp>
    )
  }
)
Button.displayName = 'Button'

export { Button, buttonVariants }
