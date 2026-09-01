import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-strema-primary text-white',
        secondary:
          'border-transparent bg-strema-secondary text-white',
        wood:
          'border-transparent bg-strema-wood-dark text-white',
        outline:
          'border-strema-primary text-strema-primary bg-transparent',
        success:
          'border-transparent bg-strema-success/15 text-strema-success',
        warning:
          'border-transparent bg-strema-warning/15 text-strema-warning',
        error:
          'border-transparent bg-strema-error/15 text-strema-error',
        info:
          'border-transparent bg-strema-info/15 text-strema-info',
        muted:
          'border-transparent bg-strema-bg text-strema-text-light',
      },
      size: {
        sm: 'px-2 py-0 text-[10px]',
        md: 'px-2.5 py-0.5 text-xs',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  onRemove?: () => void
}

function Badge({ className, variant, size, onRemove, children, ...props }: BadgeProps) {
  return (
    <div
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    >
      {children}
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          className="ml-0.5 rounded-full hover:bg-black/10 p-0.5 transition-colors"
          aria-label="Remover"
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

export { Badge, badgeVariants }
