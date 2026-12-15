import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Star } from 'lucide-react'
import { Badge, Card, cn } from '@nexcart/ui'
import { useDisplayPrice } from '../../../stores/currency-store'
import { HighlightedText } from '../../search/components/highlighted-text'
import type { ProductBadge, ProductListItem, StockStatus } from '../types'

const BADGE_LABEL: Record<ProductBadge, string> = {
  new: 'New',
  sale: 'Sale',
  featured: 'Featured',
  limited_stock: 'Limited Stock',
  backorder: 'Backorder',
  preorder: 'Preorder',
}

const BADGE_VARIANT: Record<
  ProductBadge,
  'default' | 'secondary' | 'outline' | 'destructive' | 'success'
> = {
  new: 'success',
  sale: 'destructive',
  featured: 'default',
  limited_stock: 'destructive',
  backorder: 'outline',
  preorder: 'secondary',
}

export function getStockBadgeInfo(status: StockStatus): {
  label: string
  className: string
} {
  switch (status) {
    case 'in_stock':
      return {
        label: 'In stock',
        className: 'text-emerald-600 dark:text-emerald-400',
      }
    case 'low_stock':
      return {
        label: 'Low stock',
        className: 'text-amber-600 dark:text-amber-400',
      }
    case 'backorder':
      return {
        label: 'Preorder / Backorder',
        className: 'text-sky-600 dark:text-sky-400',
      }
    case 'out_of_stock':
      return {
        label: 'Out of stock',
        className: 'text-red-600 dark:text-red-400',
      }
  }
}

export interface ProductCardProps {
  product: ProductListItem
  viewMode?: 'grid' | 'list'
  highlightQuery?: string
}

export function ProductCard({
  product,
  viewMode = 'grid',
  highlightQuery,
}: ProductCardProps) {
  const stockInfo = getStockBadgeInfo(product.stockStatus)
  const { format: formatDisplayPrice } = useDisplayPrice()
  const isList = viewMode === 'list'
  const swatches = product.variantSwatches ?? []
  const [activeSwatchId, setActiveSwatchId] = useState<string | null>(
    swatches[0]?.id ?? null,
  )
  const activeSwatch =
    swatches.find((s) => s.id === activeSwatchId) ?? swatches[0] ?? null
  const displayPriceCents = activeSwatch?.priceCents ?? product.basePriceCents

  return (
    <Card
      className={cn(
        'group overflow-hidden transition-shadow hover:shadow-md',
        isList ? 'flex flex-col sm:flex-row' : 'flex flex-col',
      )}
    >
      <Link
        to="/products/$slug"
        params={{ slug: product.slug }}
        className={cn(
          'relative block overflow-hidden bg-zinc-100 dark:bg-zinc-900',
          isList
            ? 'aspect-4/3 w-full shrink-0 sm:w-56'
            : 'aspect-4/3 w-full',
        )}
      >
        {product.primaryImageUrl ? (
          <img
            src={product.primaryImageUrl}
            alt={product.primaryImageAlt ?? product.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-zinc-400">
            No image
          </div>
        )}

        {product.badge ? (
          <Badge
            variant={BADGE_VARIANT[product.badge]}
            className="absolute top-3 left-3"
          >
            {BADGE_LABEL[product.badge]}
          </Badge>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span>{product.category?.name ?? product.brand ?? 'NexCart'}</span>
            <span className={cn('font-medium', stockInfo.className)}>
              {stockInfo.label}
            </span>
          </div>

          <Link
            to="/products/$slug"
            params={{ slug: product.slug }}
            className="mt-1.5 block text-base font-semibold tracking-tight text-zinc-900 transition-colors group-hover:text-zinc-700 dark:text-zinc-100 dark:group-hover:text-white"
          >
            <HighlightedText text={product.title} query={highlightQuery} />
          </Link>

          {product.shortDescription ? (
            <p className="mt-1.5 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">
              <HighlightedText
                text={product.shortDescription}
                query={highlightQuery}
              />
            </p>
          ) : null}
          {swatches.length > 1 ? (
            <div
              className="mt-3 flex flex-wrap items-center gap-1.5"
              aria-label="Available options"
            >
              {swatches.slice(0, 5).map((swatch) => {
                const isSelected = activeSwatch?.id === swatch.id
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    title={swatch.title}
                    aria-label={`Preview ${swatch.title}`}
                    onClick={() => setActiveSwatchId(swatch.id)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border text-[11px] transition-all',
                      swatch.colorHex
                        ? 'h-5 w-5 justify-center p-0.5'
                        : 'px-2 py-0.5',
                      isSelected
                        ? 'border-zinc-900 ring-1 ring-zinc-900 dark:border-zinc-100 dark:ring-zinc-100'
                        : 'border-zinc-300 hover:border-zinc-500 dark:border-zinc-700',
                    )}
                  >
                    {swatch.colorHex ? (
                      <span
                        className="h-full w-full rounded-full"
                        style={{ backgroundColor: swatch.colorHex }}
                      />
                    ) : (
                      <span className="max-w-16 truncate">{swatch.title}</span>
                    )}
                  </button>
                )
              })}
              {activeSwatch ? (
                <span className="ml-1 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                  {activeSwatch.title}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="mt-4 flex items-end justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {formatDisplayPrice(displayPriceCents, product.currency)}
            </span>
            {product.compareAtPriceCents &&
            product.compareAtPriceCents > displayPriceCents ? (
              <span className="text-xs text-zinc-400 line-through">
                {formatDisplayPrice(product.compareAtPriceCents, product.currency)}
              </span>
            ) : null}
          </div>

          {product.averageRating !== null && product.reviewCount > 0 ? (
            <div className="flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-400">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span>{product.averageRating.toFixed(1)}</span>
              <span>({product.reviewCount})</span>
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  )
}
