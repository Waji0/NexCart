import { Button, Input, Label, Separator } from '@nexcart/ui'
import type { ProductBadge } from '../../catalog/types'
import type { SearchFacetCount } from '../types'

export interface FilterSidebarProps {
  facets: {
    categories: SearchFacetCount[]
    brands: SearchFacetCount[]
    badges: SearchFacetCount[]
  }
  activeCategory?: string
  activeBrand?: string
  activeBadge?: ProductBadge
  minPrice?: number
  maxPrice?: number
  minRating?: number
  inStockOnly: boolean
  onUpdate: (patch: {
    category?: string
    brand?: string
    badge?: ProductBadge
    minPrice?: number
    maxPrice?: number
    minRating?: number
    inStock?: boolean
  }) => void
  onReset: () => void
}

export function FilterSidebar({
  facets,
  activeCategory,
  activeBrand,
  activeBadge,
  minPrice,
  maxPrice,
  minRating,
  inStockOnly,
  onUpdate,
  onReset,
}: FilterSidebarProps) {
  return (
    <aside
      aria-label="Search filters"
      className="space-y-6 rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Filters</h2>
        <Button type="button" variant="ghost" size="sm" onClick={onReset}>
          Reset all
        </Button>
      </div>

      <Separator />

      <div className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Availability
        </p>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => onUpdate({ inStock: e.target.checked })}
            className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
          />
          In stock only
        </label>
      </div>

      {facets.categories.length > 0 ? (
        <>
          <Separator />
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Category
            </p>
            <div className="space-y-1">
              {facets.categories.map((cat) => {
                const selected = activeCategory === cat.value
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() =>
                      onUpdate({
                        category: selected ? undefined : cat.value,
                      })
                    }
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                      selected
                        ? 'bg-zinc-900 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900'
                        : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span className="text-xs opacity-70">{cat.count}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </>
      ) : null}

      {facets.brands.length > 0 ? (
        <>
          <Separator />
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Brand
            </p>
            <div className="space-y-1">
              {facets.brands.map((brand) => {
                const selected = activeBrand === brand.value
                return (
                  <button
                    key={brand.value}
                    type="button"
                    onClick={() =>
                      onUpdate({
                        brand: selected ? undefined : brand.value,
                      })
                    }
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                      selected
                        ? 'bg-zinc-900 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900'
                        : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <span>{brand.label}</span>
                    <span className="text-xs opacity-70">{brand.count}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </>
      ) : null}

      <Separator />

      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Price Range ($)
        </p>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="filter-min-price" className="text-xs">
              Min
            </Label>
            <Input
              id="filter-min-price"
              type="number"
              min={0}
              placeholder="0"
              value={minPrice ?? ''}
              onChange={(e) => {
                const val = e.target.value
                onUpdate({
                  minPrice: val === '' ? undefined : Math.max(0, Number(val)),
                })
              }}
              className="h-9"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="filter-max-price" className="text-xs">
              Max
            </Label>
            <Input
              id="filter-max-price"
              type="number"
              min={0}
              placeholder="500"
              value={maxPrice ?? ''}
              onChange={(e) => {
                const val = e.target.value
                onUpdate({
                  maxPrice: val === '' ? undefined : Math.max(0, Number(val)),
                })
              }}
              className="h-9"
            />
          </div>
        </div>
      </div>

      <Separator />

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Minimum Rating
        </p>
        <div className="flex flex-wrap gap-1.5">
          {[4, 3].map((stars) => {
            const selected = minRating === stars
            return (
              <Button
                key={stars}
                type="button"
                size="sm"
                variant={selected ? 'default' : 'outline'}
                onClick={() =>
                  onUpdate({ minRating: selected ? undefined : stars })
                }
              >
                {stars}★ &amp; up
              </Button>
            )
          })}
        </div>
      </div>

      {facets.badges.length > 0 ? (
        <>
          <Separator />
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Tag / Badge
            </p>
            <div className="flex flex-wrap gap-1.5">
              {facets.badges.map((badge) => {
                const selected = activeBadge === badge.value
                return (
                  <Button
                    key={badge.value}
                    type="button"
                    size="sm"
                    variant={selected ? 'default' : 'outline'}
                    className="capitalize"
                    onClick={() =>
                      onUpdate({
                        badge: selected
                          ? undefined
                          : (badge.value as ProductBadge),
                      })
                    }
                  >
                    {badge.label} ({badge.count})
                  </Button>
                )
              })}
            </div>
          </div>
        </>
      ) : null}
    </aside>
  )
}
