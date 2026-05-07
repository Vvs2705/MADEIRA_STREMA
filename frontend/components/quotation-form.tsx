'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { QuotationSchema, type QuotationFormData } from '@/lib/validators'
import { cn } from '@/lib/utils'

interface QuotationFormProps {
  onSubmit: (data: QuotationFormData) => Promise<void>
  isLoading?: boolean
  error?: string | null
}

export function QuotationForm({
  onSubmit,
  isLoading = false,
  error = null,
}: QuotationFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<QuotationFormData>({
    resolver: zodResolver(QuotationSchema),
    defaultValues: {
      product_id: '',
      quantity: undefined,
      cep: '',
    },
  })

  const pending = isLoading || isSubmitting

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      aria-label="Formulário de cotação"
      className="space-y-6"
    >
      {/* Erro global da API */}
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Produto */}
      <div className="space-y-2">
        <Label htmlFor="product_id">Produto</Label>
        <Input
          id="product_id"
          placeholder="Ex.: Palete PBR 1,00 x 1,20"
          aria-describedby={errors.product_id ? 'product_id-error' : undefined}
          aria-invalid={!!errors.product_id}
          className={cn(errors.product_id && 'border-destructive')}
          {...register('product_id')}
        />
        {errors.product_id && (
          <p
            id="product_id-error"
            className="text-sm text-destructive"
            role="alert"
          >
            {errors.product_id.message}
          </p>
        )}
      </div>

      {/* Quantidade */}
      <div className="space-y-2">
        <Label htmlFor="quantity">Quantidade</Label>
        <Input
          id="quantity"
          type="number"
          min={1}
          placeholder="Ex.: 100"
          aria-describedby={errors.quantity ? 'quantity-error' : undefined}
          aria-invalid={!!errors.quantity}
          className={cn(errors.quantity && 'border-destructive')}
          {...register('quantity', { valueAsNumber: true })}
        />
        {errors.quantity && (
          <p id="quantity-error" className="text-sm text-destructive" role="alert">
            {errors.quantity.message}
          </p>
        )}
      </div>

      {/* CEP */}
      <div className="space-y-2">
        <Label htmlFor="cep">CEP de entrega</Label>
        <Input
          id="cep"
          placeholder="12345-678"
          maxLength={9}
          aria-describedby={errors.cep ? 'cep-error' : 'cep-hint'}
          aria-invalid={!!errors.cep}
          className={cn(errors.cep && 'border-destructive')}
          {...register('cep')}
        />
        {errors.cep ? (
          <p id="cep-error" className="text-sm text-destructive" role="alert">
            {errors.cep.message}
          </p>
        ) : (
          <p id="cep-hint" className="text-sm text-muted-foreground">
            Usado para calcular o frete
          </p>
        )}
      </div>

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            Calculando cotação...
          </>
        ) : (
          'Solicitar Cotação'
        )}
      </Button>
    </form>
  )
}
