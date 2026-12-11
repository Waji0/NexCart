import { useStore } from '@tanstack/react-store'
import { LayoutGrid, List } from 'lucide-react'
import { Button } from '@nexcart/ui'
import {
  catalogStore,
  setCatalogViewMode,
} from '../../../stores/catalog-store'
import type { CatalogSortOption, CategorySummary } from '../types'

export interface CatalogToolbarProps {
  categories: CategorySummary[]
  activeCategorySlug?: string
  sort: CatalogSortOption
  inStockOnly: boolean
  totalCount: number
  hideCategoryPills?: boolean
  onCategoryChange?: (slug: string | undefined) => void
  onSortChange: (sort: CatalogSortOption) => void
  onInStockChange: (inStockOnly: boolean) => void
}

export function CatalogToolbar({
  categories,
  activeCategorySlug,
  sort,
  inStockOnly,
  totalCount,
  hideCategoryPills = false,
  onCategoryChange,
  onSortChange,
  onInStockChange,
}: CatalogToolbarProps) {
  const viewMode = useStore(catalogStore, (state) => state.viewMode)

  return (
    <div className="space-y-4">
      {!hideCategoryPills && onCategoryChange ? (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter by category"
        >
          <Button
            type="button"
            size="sm"
            variant={!activeCategorySlug ? 'default' : 'outline'}
            onClick={() => onCategoryChange(undefined)}
          >
            All
          </Button>
          {categories.map((cat) => (
            <Button
              key={cat.id}
              type="button"
              size="sm"
              variant={activeCategorySlug === cat.slug ? 'default' : 'outline'}
              onClick={() => onCategoryChange(cat.slug)}
            >
              {cat.name}
              <span className="ml-1 text-xs opacity-70">
                ({cat.productCount})
              </span>
            </Button>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/40">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Showing <strong className="text-zinc-900 dark:text-zinc-100">{totalCount}</strong>{' '}
          {totalCount === 1 ? 'product' : 'products'}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => onInStockChange(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 accent-zinc-900 dark:accent-zinc-100"
            />
            In stock only
          </label>

          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) =>
              onSortChange(e.target.value as CatalogSortOption)
            }
            className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          >
            <option value="featured">Sort: Featured</option>
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>

          <div
            className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-700 dark:bg-zinc-950"
            role="group"
            aria-label="View mode"
          >
            <Button
              type="button"
              size="icon"
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              className="h-8 w-8"
              aria-label="Grid view"
              onClick={() => setCatalogViewMode('grid')}
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant={viewMode === 'list' ? 'secondary' : 'ghost'}
              className="h-8 w-8"
              aria-label="List view"
              onClick={() => setCatalogViewMode('list')}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
