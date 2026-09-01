'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import {
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Package,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  useProducts,
  type ProductCategory,
  type ProductSummary,
} from '@/hooks/use-products'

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

const CATEGORY_COLORS: Record<ProductCategory, string> = {
  FABRICACAO: 'bg-green-100 text-green-800',
  LOCACAO: 'bg-amber-100 text-amber-800',
  VENDA: 'bg-blue-100 text-blue-800',
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function ProductCardSkeleton() {
  return (
    <Card className="overflow-hidden">
      <Skeleton className="h-48 w-full" />
      <CardContent className="p-4 space-y-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-5 w-1/3" />
      </CardContent>
    </Card>
  )
}

function ProductCard({ product }: { product: ProductSummary }) {
  const imageUrl = product.images[0] ?? null

  return (
    <Card className="overflow-hidden flex flex-col transition-shadow hover:shadow-md">
      <Link
        href={`/products/${product.id}`}
        aria-label={`Ver detalhes de ${product.name}`}
      >
        <div className="relative h-48 bg-muted">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={product.name}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <Package className="h-16 w-16 text-muted-foreground/40" aria-hidden="true" />
            </div>
          )}
        </div>
      </Link>

      <CardContent className="p-4 flex-1 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/products/${product.id}`}>
            <h2 className="font-semibold leading-tight hover:text-primary transition-colors line-clamp-2">
              {product.name}
            </h2>
          </Link>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_COLORS[product.category]}`}
          >
            {CATEGORY_LABELS[product.category]}
          </span>
        </div>

        <p className="text-xs text-muted-foreground font-mono">SKU: {product.sku}</p>

        {product.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">
            {product.description}
          </p>
        )}

        <p className="text-lg font-bold text-primary">
          {formatCurrency(product.priceUnit)}
          <span className="text-xs font-normal text-muted-foreground ml-1">/un</span>
        </p>

        {product.stock <= 10 && product.stock > 0 && (
          <p className="text-xs text-amber-600 font-medium">
            Apenas {product.stock} em estoque
          </p>
        )}
        {product.stock === 0 && (
          <p className="text-xs text-destructive font-medium">Fora de estoque</p>
        )}
      </CardContent>

      <CardFooter className="p-4 pt-0">
        <Button asChild className="w-full" size="sm" disabled={product.stock === 0}>
          <Link href={`/products/${product.id}`}>
            <ShoppingCart className="h-4 w-4 mr-2" aria-hidden="true" />
            {product.stock === 0 ? 'Indisponível' : 'Ver produto'}
          </Link>
        </Button>
      </CardFooter>
    </Card>
  )
}

function EmptyState({ hasFilters }: { hasFilters: boolean }) {
  return (
    <div className="col-span-full flex flex-col items-center gap-4 py-20 text-center">
      <Package className="h-16 w-16 text-muted-foreground/40" aria-hidden="true" />
      <div>
        <p className="font-semibold text-lg">Nenhum produto encontrado</p>
        <p className="text-sm text-muted-foreground mt-1">
          {hasFilters
            ? 'Tente ajustar os filtros ou limpar a busca.'
            : 'Nenhum produto disponível no momento.'}
        </p>
      </div>
    </div>
  )
}

function Pagination({
  current,
  total,
  onPage,
}: {
  current: number
  total: number
  onPage: (page: number) => void
}) {
  if (total <= 1) return null

  return (
    <nav
      className="flex items-center justify-center gap-2 mt-8"
      aria-label="Paginação"
    >
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPage(current - 1)}
        disabled={current <= 1}
        aria-label="Página anterior"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </Button>

      <span className="text-sm text-muted-foreground px-2">
        Página {current} de {total}
      </span>

      <Button
        variant="outline"
        size="sm"
        onClick={() => onPage(current + 1)}
        disabled={current >= total}
        aria-label="Próxima página"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </nav>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ProductsPage() {
  const [searchInput, setSearchInput] = useState('')

  const { products, total, totalPages, currentPage, isLoading, error, setFilters, filters } =
    useProducts({ limit: 12 })

  const handleSearch = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      setFilters({ search: searchInput || undefined, page: 1 })
    },
    [searchInput, setFilters],
  )

  const handleCategoryChange = useCallback(
    (value: string) => {
      setFilters({
        category: value === 'ALL' ? undefined : (value as ProductCategory),
        page: 1,
      })
    },
    [setFilters],
  )

  const handlePriceMinChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value ? parseInt(e.target.value) * 100 : undefined
      setFilters({ priceMin: val, page: 1 })
    },
    [setFilters],
  )

  const handlePriceMaxChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value ? parseInt(e.target.value) * 100 : undefined
      setFilters({ priceMax: val, page: 1 })
    },
    [setFilters],
  )

  const clearFilters = useCallback(() => {
    setSearchInput('')
    setFilters({ search: undefined, category: undefined, priceMin: undefined, priceMax: undefined, page: 1 })
  }, [setFilters])

  const hasFilters = !!(
    filters.search ||
    filters.category ||
    filters.priceMin !== undefined ||
    filters.priceMax !== undefined
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Catálogo de Produtos</h1>
        <p className="text-muted-foreground mt-1">
          {isLoading ? 'Carregando...' : `${total} produto${total !== 1 ? 's' : ''} disponíve${total !== 1 ? 'is' : 'l'}`}
        </p>
      </div>

      {/* Filtros */}
      <div className="mb-6 space-y-4">
        {/* Busca */}
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative flex-1 max-w-md">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              placeholder="Buscar por nome, descrição ou SKU..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
              aria-label="Buscar produtos"
            />
          </div>
          <Button type="submit" variant="outline">
            Buscar
          </Button>
        </form>

        {/* Filtros adicionais */}
        <div className="flex flex-wrap gap-3 items-center">
          <SlidersHorizontal className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />

          <Select
            onValueChange={handleCategoryChange}
            value={filters.category ?? 'ALL'}
          >
            <SelectTrigger className="w-44" aria-label="Filtrar por categoria">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todas as categorias</SelectItem>
              <SelectItem value="FABRICACAO">Fabricação</SelectItem>
              <SelectItem value="LOCACAO">Locação</SelectItem>
              <SelectItem value="VENDA">Venda</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex items-center gap-2">
            <Input
              type="number"
              placeholder="Preço mín (R$)"
              min={0}
              className="w-36"
              onChange={handlePriceMinChange}
              aria-label="Preço mínimo"
            />
            <span className="text-muted-foreground text-sm">até</span>
            <Input
              type="number"
              placeholder="Preço máx (R$)"
              min={0}
              className="w-36"
              onChange={handlePriceMaxChange}
              aria-label="Preço máximo"
            />
          </div>

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Limpar filtros
            </Button>
          )}
        </div>
      </div>

      {/* Grid de produtos */}
      {error ? (
        <div
          className="rounded-md bg-destructive/10 border border-destructive/20 p-6 text-center"
          role="alert"
        >
          <p className="text-destructive text-sm">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => window.location.reload()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {isLoading
              ? Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
              : products.length === 0
                ? <EmptyState hasFilters={hasFilters} />
                : products.map((product) => <ProductCard key={product.id} product={product} />)
            }
          </div>

          {!isLoading && products.length > 0 && (
            <Pagination
              current={currentPage}
              total={totalPages}
              onPage={(page) => setFilters({ page })}
            />
          )}
        </>
      )}
    </div>
  )
}
