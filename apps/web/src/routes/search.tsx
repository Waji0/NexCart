import { useEffect, useState } from 'react'
import { useDebouncedCallback } from '@tanstack/react-pacer'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { useStore } from '@tanstack/react-store'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { LayoutGrid, List, Search, Sparkles, X } from 'lucide-react'
import { z } from 'zod'
import { Badge, Button, Input } from '@nexcart/ui'
import { semanticSearchFn } from '../features/ai/server'
import { ProductCard } from '../features/catalog/components/product-card'
import { ProductGridSkeleton } from '../features/catalog/components/product-grid-skeleton'
import { FilterSidebar } from '../features/search/components/filter-sidebar'
import { VirtualizedProductList } from '../features/search/components/virtualized-product-list'
import {
  popularSearchesQueryOptions,
  searchProductsQueryOptions,
} from '../features/search/queries'
import type { SearchSortOption } from '../features/search/types'
import { catalogStore, setCatalogViewMode } from '../stores/catalog-store'
import { recordRecentSearch } from '../stores/search-store'

const searchRouteSchema = z.object({
  q: z.string().optional(),
  category: z.string().optional(),
  brand: z.string().optional(),
  minPrice: z.number().min(0).optional(),
  maxPrice: z.number().min(0).optional(),
  minRating: z.number().min(1).max(5).optional(),
  badge: z
    .enum([
      'new',
      'sale',
      'featured',
      'limited_stock',
      'backorder',
      'preorder',
    ])
    .optional(),
  inStock: z.boolean().optional().default(false),
  sort: z
    .enum([
      'relevance',
      'featured',
      'newest',
      'price_asc',
      'price_desc',
      'rating_desc',
    ])
    .optional()
    .default('relevance'),
  page: z.number().int().min(1).optional().default(1),
})

export const Route = createFileRoute('/search')({
  validateSearch: searchRouteSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(
      searchProductsQueryOptions({
        q: deps.q,
        category: deps.category,
        brand: deps.brand,
        minPrice: deps.minPrice,
        maxPrice: deps.maxPrice,
        minRating: deps.minRating,
        badge: deps.badge,
        inStockOnly: deps.inStock,
        sort: deps.sort,
        page: deps.page,
      }),
    )
    return { q: deps.q }
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData?.q
          ? `Search: "${loaderData.q}" | NexCart`
          : 'Search Products | NexCart',
      },
    ],
  }),
  pendingComponent: () => (
    <section className="mx-auto w-full max-w-6xl px-4 py-12">
      <ProductGridSkeleton count={8} />
    </section>
  ),
  component: SearchPage,
})

function SearchPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/search' })
  const viewMode = useStore(catalogStore, (state) => state.viewMode)
  const [queryInput, setQueryInput] = useState(search.q ?? '')
  const [semanticMode, setSemanticMode] = useState(false)

  useEffect(() => {
    setQueryInput(search.q ?? '')
    if (search.q) {
      recordRecentSearch(search.q)
    }
  }, [search.q])

  const { data: results } = useSuspenseQuery(
    searchProductsQueryOptions({
      q: search.q,
      category: search.category,
      brand: search.brand,
      minPrice: search.minPrice,
      maxPrice: search.maxPrice,
      minRating: search.minRating,
      badge: search.badge,
      inStockOnly: search.inStock,
      sort: search.sort,
      page: search.page,
    }),
  )

  const trimmedQuery = (search.q ?? '').trim()
  const isNaturalLanguage = trimmedQuery.split(/\s+/).filter(Boolean).length >= 2
  const autoSemanticTriggered = isNaturalLanguage && results.items.length < 3
  const showSemantic = semanticMode || autoSemanticTriggered

  const { data: semanticResults } = useQuery({
    queryKey: ['ai', 'semantic-search', trimmedQuery] as const,
    queryFn: () => semanticSearchFn({ data: { query: trimmedQuery, limit: 6 } }),
    enabled: showSemantic && trimmedQuery.length >= 2,
  })

  const { data: popularSearches = [] } = useQuery(popularSearchesQueryOptions())

  const debouncedQueryUpdate = useDebouncedCallback(
    (nextQ: string) => {
      void navigate({
        search: (prev) => ({
          ...prev,
          q: nextQ.trim() || undefined,
          page: 1,
        }),
      })
    },
    { wait: 350 },
  )

  function updateFilters(
    patch: Partial<{
      q: string | undefined
      category: string | undefined
      brand: string | undefined
      minPrice: number | undefined
      maxPrice: number | undefined
      minRating: number | undefined
      badge:
        | 'new'
        | 'sale'
        | 'featured'
        | 'limited_stock'
        | 'backorder'
        | 'preorder'
        | undefined
      inStock: boolean
      sort: SearchSortOption
      page: number
    }>,
  ) {
    void navigate({
      search: (prev) => ({
        ...prev,
        ...patch,
        page: patch.page ?? 1,
      }),
    })
  }

  function resetAll() {
    setQueryInput('')
    void navigate({
      search: {
        q: undefined,
        category: undefined,
        brand: undefined,
        minPrice: undefined,
        maxPrice: undefined,
        minRating: undefined,
        badge: undefined,
        inStock: false,
        sort: 'relevance',
        page: 1,
      },
    })
  }

  const activeChips: Array<{ label: string; onRemove: () => void }> = []
  if (search.category) {
    activeChips.push({
      label: `Category: ${search.category}`,
      onRemove: () => updateFilters({ category: undefined }),
    })
  }
  if (search.brand) {
    activeChips.push({
      label: `Brand: ${search.brand}`,
      onRemove: () => updateFilters({ brand: undefined }),
    })
  }
  if (search.minPrice !== undefined) {
    activeChips.push({
      label: `Min: $${search.minPrice}`,
      onRemove: () => updateFilters({ minPrice: undefined }),
    })
  }
  if (search.maxPrice !== undefined) {
    activeChips.push({
      label: `Max: $${search.maxPrice}`,
      onRemove: () => updateFilters({ maxPrice: undefined }),
    })
  }
  if (search.minRating !== undefined) {
    activeChips.push({
      label: `${search.minRating}★ & up`,
      onRemove: () => updateFilters({ minRating: undefined }),
    })
  }
  if (search.badge) {
    activeChips.push({
      label: `Tag: ${search.badge.replace('_', ' ')}`,
      onRemove: () => updateFilters({ badge: undefined }),
    })
  }
  if (search.inStock) {
    activeChips.push({
      label: 'In stock only',
      onRemove: () => updateFilters({ inStock: false }),
    })
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            {search.q ? `Search results for "${search.q}"` : 'Search Catalog'}
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {results.total} {results.total === 1 ? 'product' : 'products'} found
          </p>
        </div>

        <div className="flex w-full max-w-lg items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input
              type="search"
              aria-label="Search query"
              placeholder="Search by product, brand, or meaning..."
              value={queryInput}
              onChange={(e) => {
                const next = e.target.value
                setQueryInput(next)
                debouncedQueryUpdate(next)
              }}
              className="pl-9"
            />
          </div>
          <Button
            type="button"
            variant={semanticMode ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSemanticMode((prev) => !prev)}
            className="shrink-0 gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Semantic
          </Button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-4">
        <div className="lg:col-span-1">
          <FilterSidebar
            facets={results.facets}
            activeCategory={search.category}
            activeBrand={search.brand}
            activeBadge={search.badge}
            minPrice={search.minPrice}
            maxPrice={search.maxPrice}
            minRating={search.minRating}
            inStockOnly={search.inStock}
            onUpdate={(patch) => updateFilters(patch)}
            onReset={resetAll}
          />
        </div>

        <div className="space-y-6 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/40">
            <div className="flex flex-wrap items-center gap-1.5">
              {activeChips.length === 0 ? (
                <span className="text-xs text-zinc-500">
                  No active filters
                </span>
              ) : (
                activeChips.map((chip) => (
                  <Badge key={chip.label} variant="secondary" className="gap-1">
                    {chip.label}
                    <button
                      type="button"
                      onClick={chip.onRemove}
                      aria-label={`Remove ${chip.label}`}
                      className="ml-0.5 hover:text-zinc-900 dark:hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))
              )}
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Sort search results"
                value={search.sort}
                onChange={(e) =>
                  updateFilters({ sort: e.target.value as SearchSortOption })
                }
                className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              >
                <option value="relevance">Sort: Relevance</option>
                <option value="featured">Sort: Featured</option>
                <option value="newest">Sort: Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating_desc">Highest Rated</option>
              </select>

              <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-700 dark:bg-zinc-950">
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
                  aria-label="Virtualized list view"
                  onClick={() => setCatalogViewMode('list')}
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {showSemantic && semanticResults && semanticResults.products.length > 0 ? (
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4 dark:border-amber-900/40 dark:bg-amber-950/20">
              <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                {semanticMode
                  ? `Semantic AI Matches (${semanticResults.mode})`
                  : `AI Vibe Matches for "${trimmedQuery}" (${semanticResults.mode})`}
              </p>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {semanticResults.products.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={{
                      id: p.id,
                      title: p.title,
                      slug: p.slug,
                      shortDescription: p.shortDescription,
                      brand: p.brand,
                      badge: null,
                      basePriceCents: p.basePriceCents,
                      compareAtPriceCents: null,
                      currency: p.currency,
                      isFeatured: false,
                      primaryImageUrl: p.imageUrl,
                      primaryImageAlt: p.title,
                      category: null,
                      stockStatus: p.inStock ? 'in_stock' : 'out_of_stock',
                      totalStock: p.inStock ? 10 : 0,
                      averageRating: null,
                      reviewCount: 0,
                    }}
                    highlightQuery={search.q}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {results.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 p-12 text-center dark:border-zinc-700">
              <p className="text-base font-medium">No matching products</p>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                Try a different search term or clear one of your active filters.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {popularSearches.map((term) => (
                  <Button
                    key={term}
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => updateFilters({ q: term })}
                  >
                    Try &ldquo;{term}&rdquo;
                  </Button>
                ))}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="mt-4"
                onClick={resetAll}
              >
                Reset all filters
              </Button>
            </div>
          ) : viewMode === 'list' ? (
            <VirtualizedProductList
              items={results.items}
              highlightQuery={search.q}
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {results.items.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  highlightQuery={search.q}
                />
              ))}
            </div>
          )}

          {results.totalPages > 1 ? (
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={results.page <= 1}
                onClick={() =>
                  updateFilters({ page: Math.max(1, results.page - 1) })
                }
              >
                Previous
              </Button>
              <span className="text-sm text-zinc-600 dark:text-zinc-400">
                Page {results.page} of {results.totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={results.page >= results.totalPages}
                onClick={() =>
                  updateFilters({
                    page: Math.min(results.totalPages, results.page + 1),
                  })
                }
              >
                Next
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
