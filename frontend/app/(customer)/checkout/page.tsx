'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, Package, Loader2, MapPin, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useCart } from '@/hooks/use-cart'
import { post } from '@/lib/api-client'
import axios from 'axios'

// ---------------------------------------------------------------------------
// Schema e tipos
// ---------------------------------------------------------------------------

const CheckoutSchema = z.object({
  street: z.string().min(3, 'Rua obrigatória').max(200),
  number: z.string().min(1, 'Número obrigatório').max(20),
  complement: z.string().max(100).optional(),
  zip: z
    .string()
    .regex(/^\d{5}-?\d{3}$/, 'CEP inválido — use 12345-678'),
  city: z.string().min(2, 'Cidade obrigatória').max(100),
  state: z
    .string()
    .length(2, 'Use a sigla do estado (ex: SP)')
    .toUpperCase(),
  notes: z.string().max(1000).optional(),
})

type CheckoutFormData = z.infer<typeof CheckoutSchema>

interface CreateOrderResponse {
  order: {
    id: string
    orderNumber: string
    status: string
    total: number
    createdAt: string
  }
  stripePaymentIntentId: string
  stripeClientSecret: string
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatCurrency(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

function formatCep(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (digits.length > 5) return `${digits.slice(0, 5)}-${digits.slice(5, 8)}`
  return digits
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function CartSummarySkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2].map((i) => (
        <div key={i} className="flex gap-3">
          <Skeleton className="h-12 w-12 rounded-md shrink-0" />
          <div className="flex-1 space-y-1">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  )
}

function FormField({
  label,
  id,
  error,
  required,
  children,
}: {
  label: string
  id: string
  error?: string
  required?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-destructive ml-1" aria-hidden="true">*</span>}
      </Label>
      {children}
      {error && (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function CheckoutPage() {
  const router = useRouter()
  const { cart, isLoading: isCartLoading } = useCart()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CheckoutFormData>({
    resolver: zodResolver(CheckoutSchema),
  })

  const onSubmit = async (data: CheckoutFormData) => {
    setIsSubmitting(true)
    setServerError(null)

    try {
      const { order } = await post<CreateOrderResponse>('/api/orders', {
        shippingAddress: {
          street: data.street,
          number: data.number,
          complement: data.complement,
          zip: data.zip,
          city: data.city,
          state: data.state,
        },
        notes: data.notes || undefined,
      })

      router.push(`/orders/${order.id}/payment`)
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data?.error ?? 'Erro ao criar pedido. Tente novamente.')
        : 'Erro inesperado. Tente novamente.'

      setServerError(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const itemCount = cart?.items.length ?? 0
  const isCartEmpty = !isCartLoading && itemCount === 0

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      {/* Header */}
      <div className="mb-6">
        <Link
          href="/cart"
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar ao carrinho
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Finalizar Pedido</h1>
      </div>

      {/* Carrinho vazio */}
      {isCartEmpty && (
        <Card>
          <CardContent className="py-16 text-center">
            <Package className="h-12 w-12 text-muted-foreground/40 mx-auto mb-3" aria-hidden="true" />
            <p className="font-semibold">Carrinho vazio</p>
            <p className="text-sm text-muted-foreground mt-1">
              Adicione produtos antes de finalizar.
            </p>
            <Button asChild className="mt-4">
              <Link href="/products">Ver produtos</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {!isCartEmpty && (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Formulário de endereço */}
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    Endereço de entrega
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Rua */}
                  <FormField label="Rua / Avenida" id="street" error={errors.street?.message} required>
                    <Input
                      id="street"
                      placeholder="Ex: Rua das Flores"
                      autoComplete="street-address"
                      aria-required="true"
                      aria-invalid={!!errors.street}
                      {...register('street')}
                    />
                  </FormField>

                  {/* Número + Complemento */}
                  <div className="grid grid-cols-2 gap-4">
                    <FormField label="Número" id="number" error={errors.number?.message} required>
                      <Input
                        id="number"
                        placeholder="Ex: 123"
                        aria-required="true"
                        aria-invalid={!!errors.number}
                        {...register('number')}
                      />
                    </FormField>
                    <FormField label="Complemento" id="complement" error={errors.complement?.message}>
                      <Input
                        id="complement"
                        placeholder="Apto, sala..."
                        {...register('complement')}
                      />
                    </FormField>
                  </div>

                  {/* CEP */}
                  <FormField label="CEP" id="zip" error={errors.zip?.message} required>
                    <Input
                      id="zip"
                      placeholder="00000-000"
                      maxLength={9}
                      autoComplete="postal-code"
                      aria-required="true"
                      aria-invalid={!!errors.zip}
                      {...register('zip')}
                      onChange={(e) => {
                        const formatted = formatCep(e.target.value)
                        setValue('zip', formatted, { shouldValidate: true })
                      }}
                    />
                  </FormField>

                  {/* Cidade + Estado */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2">
                      <FormField label="Cidade" id="city" error={errors.city?.message} required>
                        <Input
                          id="city"
                          placeholder="São Paulo"
                          autoComplete="address-level2"
                          aria-required="true"
                          aria-invalid={!!errors.city}
                          {...register('city')}
                        />
                      </FormField>
                    </div>
                    <FormField label="Estado (UF)" id="state" error={errors.state?.message} required>
                      <Input
                        id="state"
                        placeholder="SP"
                        maxLength={2}
                        autoComplete="address-level1"
                        aria-required="true"
                        aria-invalid={!!errors.state}
                        className="uppercase"
                        {...register('state')}
                      />
                    </FormField>
                  </div>
                </CardContent>
              </Card>

              {/* Observações */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                    Observações do pedido
                    <span className="text-xs text-muted-foreground font-normal ml-1">(opcional)</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <textarea
                    id="notes"
                    placeholder="Instruções especiais de entrega, referências, horários..."
                    className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none"
                    aria-label="Observações do pedido"
                    {...register('notes')}
                  />
                  {errors.notes && (
                    <p className="text-xs text-destructive mt-1" role="alert">
                      {errors.notes.message}
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Resumo do pedido */}
            <div className="lg:sticky lg:top-24 self-start">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Resumo</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Itens */}
                  {isCartLoading ? (
                    <CartSummarySkeleton />
                  ) : (
                    <ul className="space-y-3" aria-label="Itens do pedido">
                      {cart!.items.map((item) => (
                        <li key={item.id} className="flex gap-3 text-sm">
                          <div className="shrink-0 w-8 h-8 rounded bg-muted flex items-center justify-center">
                            <Package className="h-4 w-4 text-muted-foreground/60" aria-hidden="true" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{item.product.name}</p>
                            <p className="text-muted-foreground text-xs">
                              {item.quantity}x {formatCurrency(item.priceSnapshot)}
                            </p>
                          </div>
                          <p className="font-medium shrink-0">{formatCurrency(item.subtotal)}</p>
                        </li>
                      ))}
                    </ul>
                  )}

                  <Separator />

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span>{formatCurrency(cart?.subtotal ?? 0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Frete</span>
                      <span className="text-muted-foreground italic text-xs">A calcular</span>
                    </div>
                  </div>

                  <Separator />

                  <div className="flex justify-between font-semibold">
                    <span>Total</span>
                    <span className="text-primary">{formatCurrency(cart?.total ?? 0)}</span>
                  </div>

                  {serverError && (
                    <Alert variant="destructive" role="alert">
                      <AlertDescription className="text-sm">{serverError}</AlertDescription>
                    </Alert>
                  )}

                  <Button
                    type="submit"
                    className="w-full"
                    size="lg"
                    disabled={isSubmitting || isCartLoading}
                    aria-busy={isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                        Confirmando pedido...
                      </>
                    ) : (
                      'Confirmar pedido'
                    )}
                  </Button>

                  <p className="text-xs text-muted-foreground text-center">
                    Você será direcionado para o pagamento
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </form>
      )}
    </div>
  )
}
