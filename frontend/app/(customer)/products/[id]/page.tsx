'use client'

import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowLeft,
  ShoppingCart,
  Package,
  Minus,
  Plus,
  CheckCircle2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { useProductDetail, useAddToCart, type ProductCategory } from '@/hooks/use-products'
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

const CATEGORY_LABELS: Record<ProductCategory, string> = {
  FABRICACAO: 'Fabricação',
  LOCACAO: 'Locação',
  VENDA: 'Venda',
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function PageSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <Skeleton className="h-96 rounded-xl" />
      <div className="space-y-4">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-5 w-1/4" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  )
}

function QuantitySelector({
  value,
  max,
  onChange,
}: {
  value: number
  max: number
  onChange: (val: number) => void
}) {
  return (
    <div className="flex items-center gap-3" role="group" aria-label="Selecionar quantidade">
      <Button
        variant="outline"
        size="icon"
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={value <= 1}
        aria-label="Diminuir quantidade"
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </Button>
      <span className="w-12 text-center font-semibold text-lg" aria-live="polite">
        {value}
      </span>
      <Button
        variant="outline"
        size="icon"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label="Aumentar quantidade"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ProductDetailPage() {
  const params = useParams()
  const productId = typeof params.id === 'string' ? params.id : ''

  const { product, isLoading, error } = useProductDetail(productId)
  const { addToCart, isLoading: isAdding } = useAddToCart()
  const { toast } = useToast()

  const [quantity, setQuantity] = useState(1)
  const [activeImage, setActiveImage] = useState(0)
  const [added, setAdded] = useState(false)

  const handleAddToCart = async () => {
    try {
      await addToCart(productId, quantity)
      setAdded(true)
      toast({
        title: 'Adicionado ao carrinho!',
        description: `${quantity}x ${product?.name} adicionado ao carrinho.`,
      })
      // Reset visual feedback após 2s
      setTimeout(() => setAdded(false), 2000)
    } catch (err) {
      toast({
        title: 'Erro ao adicionar',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      })
    }
  }

  // --- Loading state ---
  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Skeleton className="h-5 w-32 mb-6" />
        <PageSkeleton />
      </div>
    )
  }

  // --- Error state ---
  if (error || !product) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Link
          href="/products"
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar ao catálogo
        </Link>
        <Card>
          <CardContent className="py-16 text-center">
            <Package className="h-12 w-12 text-muted-foreground/40 mx-auto mb-3" aria-hidden="true" />
            <p className="text-destructive font-medium" role="alert">
              {error ?? 'Produto não encontrado.'}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const outOfStock = product.stock === 0

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
        {/* Breadcrumb */}
        <nav aria-label="Navegação de trilha" className="mb-6">
          <Link
            href="/products"
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground w-fit"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar ao catálogo
          </Link>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          {/* Galeria de imagens */}
          <div className="space-y-3">
            <div className="relative aspect-square rounded-xl overflow-hidden bg-muted">
              {product.images[activeImage] ? (
                <Image
                  src={product.images[activeImage]}
                  alt={`${product.name} — imagem ${activeImage + 1}`}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                  priority
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <Package className="h-24 w-24 text-muted-foreground/30" aria-hidden="true" />
                </div>
              )}
            </div>

            {/* Thumbnails */}
            {product.images.length > 1 && (
              <div className="flex gap-2 flex-wrap" aria-label="Galeria de imagens">
                {product.images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImage(idx)}
                    className={`relative h-16 w-16 rounded-md overflow-hidden border-2 transition-colors ${
                      activeImage === idx ? 'border-primary' : 'border-transparent hover:border-muted-foreground/40'
                    }`}
                    aria-label={`Ver imagem ${idx + 1}`}
                    aria-pressed={activeImage === idx}
                  >
                    <Image
                      src={img}
                      alt={`Miniatura ${idx + 1} de ${product.name}`}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Informações do produto */}
          <div className="space-y-5">
            {/* Categoria + nome */}
            <div>
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {CATEGORY_LABELS[product.category]}
                {product.categoryRef && ` • ${product.categoryRef.name}`}
              </span>
              <h1 className="text-2xl font-bold tracking-tight mt-1">{product.name}</h1>
              <p className="text-sm text-muted-foreground font-mono mt-1">SKU: {product.sku}</p>
            </div>

            {/* Preço */}
            <div className="space-y-1">
              <p className="text-3xl font-bold text-primary">
                {formatCurrency(product.priceUnit)}
                <span className="text-base font-normal text-muted-foreground ml-1">/unidade</span>
              </p>
              {product.priceRent && (
                <p className="text-sm text-muted-foreground">
                  Locação: {formatCurrency(product.priceRent)}/período
                </p>
              )}
            </div>

            {/* Estoque */}
            <div>
              {outOfStock ? (
                <Badge className="bg-red-100 text-red-800">Fora de estoque</Badge>
              ) : product.stock <= 10 ? (
                <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">
                  Apenas {product.stock} em estoque
                </Badge>
              ) : (
                <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                  Em estoque ({product.stock} un)
                </Badge>
              )}
            </div>

            {/* Descrição */}
            {product.description && (
              <div>
                <Separator className="mb-4" />
                <h2 className="text-sm font-semibold mb-2">Descrição</h2>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              </div>
            )}

            {/* Especificações */}
            {product.specifications && Object.keys(product.specifications).length > 0 && (
              <div>
                <Separator className="mb-4" />
                <h2 className="text-sm font-semibold mb-3">Especificações técnicas</h2>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                  {Object.entries(product.specifications).map(([key, value]) => (
                    <div key={key}>
                      <dt className="text-xs text-muted-foreground capitalize">{key}</dt>
                      <dd className="text-sm font-medium">{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <Separator />

            {/* Seletor de quantidade + botão */}
            {!outOfStock && (
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-medium mb-2">Quantidade</p>
                  <QuantitySelector
                    value={quantity}
                    max={product.stock}
                    onChange={setQuantity}
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Subtotal: {formatCurrency(product.priceUnit * quantity)}
                  </p>
                </div>

                <Button
                  className="w-full"
                  size="lg"
                  onClick={handleAddToCart}
                  disabled={isAdding || outOfStock}
                  aria-busy={isAdding}
                >
                  {added ? (
                    <>
                      <CheckCircle2 className="h-5 w-5 mr-2" aria-hidden="true" />
                      Adicionado ao carrinho!
                    </>
                  ) : isAdding ? (
                    'Adicionando...'
                  ) : (
                    <>
                      <ShoppingCart className="h-5 w-5 mr-2" aria-hidden="true" />
                      Adicionar ao carrinho
                    </>
                  )}
                </Button>

                <Button variant="outline" className="w-full" asChild>
                  <Link href="/cart">Ver carrinho</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    )
}
