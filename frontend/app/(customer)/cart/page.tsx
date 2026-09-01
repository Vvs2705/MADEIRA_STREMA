'use client'

import Link from 'next/link'
import Image from 'next/image'
import { ShoppingBag, ArrowRight, Trash2, Package, ShoppingCart } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useCart, type CartItem } from '@/hooks/use-cart'
import { useToast } from '@/hooks/use-toast'
// Toaster não é necessário aqui — useToast hook fornece notificações

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatCurrency(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function CartSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2 space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardContent className="p-4 flex gap-4">
              <Skeleton className="h-20 w-20 rounded-md shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-4 w-1/4" />
              </div>
              <Skeleton className="h-8 w-8 rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div>
        <Card>
          <CardContent className="p-6 space-y-3">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-px w-full" />
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function EmptyCart() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-20 text-center">
        <ShoppingCart className="h-16 w-16 text-muted-foreground/40" aria-hidden="true" />
        <div>
          <p className="font-semibold text-lg">Seu carrinho está vazio</p>
          <p className="text-sm text-muted-foreground mt-1">
            Explore nosso catálogo e adicione produtos.
          </p>
        </div>
        <Button asChild>
          <Link href="/products">
            <ShoppingBag className="h-4 w-4 mr-2" aria-hidden="true" />
            Ver produtos
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}

function CartItemRow({
  item,
  onRemove,
  isRemoving,
}: {
  item: CartItem
  onRemove: (id: string) => void
  isRemoving: boolean
}) {
  const imageUrl = item.product.images[0] ?? null

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex gap-4">
          {/* Imagem */}
          <Link
            href={`/products/${item.product.id}`}
            className="shrink-0"
            aria-label={`Ver detalhes de ${item.product.name}`}
          >
            <div className="relative h-20 w-20 rounded-md overflow-hidden bg-muted">
              {imageUrl ? (
                <Image
                  src={imageUrl}
                  alt={item.product.name}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <Package className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
                </div>
              )}
            </div>
          </Link>

          {/* Informações */}
          <div className="flex-1 min-w-0">
            <Link href={`/products/${item.product.id}`}>
              <h3 className="font-semibold leading-tight hover:text-primary transition-colors truncate">
                {item.product.name}
              </h3>
            </Link>
            <p className="text-xs text-muted-foreground font-mono mt-0.5">
              SKU: {item.product.sku}
            </p>
            <div className="flex items-center justify-between mt-2">
              <div>
                <p className="text-sm text-muted-foreground">
                  {formatCurrency(item.priceSnapshot)} × {item.quantity}
                </p>
                <p className="font-semibold text-primary">{formatCurrency(item.subtotal)}</p>
              </div>

              {/* Quantidade (somente leitura — para alterar vai à página de detalhe) */}
              <span className="text-sm text-muted-foreground bg-muted rounded-md px-2 py-1">
                Qtd: {item.quantity}
              </span>
            </div>
          </div>

          {/* Remover */}
          <div className="shrink-0 flex items-start">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onRemove(item.id)}
              disabled={isRemoving}
              aria-label={`Remover ${item.product.name} do carrinho`}
              className="text-muted-foreground hover:text-destructive"
            >
              {isRemoving ? (
                <span className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function OrderSummary({
  subtotal,
  tax,
  total,
  itemCount,
}: {
  subtotal: number
  tax: number
  total: number
  itemCount: number
}) {
  const frete = 0 // MVP sem frete calculado

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Resumo do pedido</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">
            Subtotal ({itemCount} {itemCount === 1 ? 'item' : 'itens'})
          </span>
          <span>{formatCurrency(subtotal)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Impostos</span>
          <span>{tax === 0 ? 'Inclusos' : formatCurrency(tax)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Frete</span>
          <span className="text-muted-foreground italic">
            {frete === 0 ? 'Calculado no checkout' : formatCurrency(frete)}
          </span>
        </div>
        <Separator />
        <div className="flex justify-between font-semibold text-base">
          <span>Total</span>
          <span className="text-primary">{formatCurrency(total)}</span>
        </div>
      </CardContent>
      <CardFooter className="flex flex-col gap-2 pt-0">
        <Button asChild className="w-full" size="lg">
          <Link href="/checkout">
            Ir para checkout
            <ArrowRight className="h-4 w-4 ml-2" aria-hidden="true" />
          </Link>
        </Button>
        <Button variant="outline" asChild className="w-full">
          <Link href="/products">
            <ShoppingBag className="h-4 w-4 mr-2" aria-hidden="true" />
            Continuar comprando
          </Link>
        </Button>
      </CardFooter>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function CartPage() {
  const { cart, isLoading, error, removeItem, isRemoving } = useCart()
  const { toast } = useToast()

  const handleRemoveItem = async (itemId: string) => {
    try {
      await removeItem(itemId)
      toast({ title: 'Item removido do carrinho.' })
    } catch (err) {
      toast({
        title: 'Erro ao remover item',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      })
    }
  }

  const itemCount = cart?.items.length ?? 0

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">Meu Carrinho</h1>
          {!isLoading && !error && (
            <p className="text-muted-foreground mt-1">
              {itemCount === 0
                ? 'Nenhum item no carrinho'
                : `${itemCount} ${itemCount === 1 ? 'item' : 'itens'}`}
            </p>
          )}
        </div>

        {/* Loading */}
        {isLoading && <CartSkeleton />}

        {/* Error */}
        {!isLoading && error && (
          <div
            className="rounded-md bg-destructive/10 border border-destructive/20 p-6 text-center"
            role="alert"
          >
            <p className="text-destructive text-sm">{error}</p>
          </div>
        )}

        {/* Carrinho vazio */}
        {!isLoading && !error && itemCount === 0 && <EmptyCart />}

        {/* Carrinho com itens */}
        {!isLoading && !error && itemCount > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Lista de itens */}
            <div className="lg:col-span-2">
              <ul className="space-y-3" aria-label="Itens no carrinho">
                {cart!.items.map((item) => (
                  <li key={item.id}>
                    <CartItemRow
                      item={item}
                      onRemove={handleRemoveItem}
                      isRemoving={isRemoving === item.id}
                    />
                  </li>
                ))}
              </ul>
            </div>

            {/* Resumo */}
            <div className="lg:sticky lg:top-24 self-start">
              <OrderSummary
                subtotal={cart!.subtotal}
                tax={cart!.tax}
                total={cart!.total}
                itemCount={itemCount}
              />
            </div>
          </div>
        )}
      </div>
    )
}
