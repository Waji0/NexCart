import { useSuspenseQuery } from '@tanstack/react-query'
import { useStore } from '@tanstack/react-store'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { Button } from '@nexcart/ui'
import { CatalogToolbar } from '../../features/catalog/components/catalog-toolbar'
import { ProductCard } from '../../features/catalog/components/product-card'
import { ProductGridSkeleton } from '../../features/catalog/components/product-grid-skeleton'
import {
  categoriesQueryOptions,
  productsQueryOptions,
} from '../../features/catalog/queries'
import { catalogStore } from '../../stores/catalog-store'

const productsSearchSchema = z.object({
  category: z.string().optional(),
  sort: z
    .enum(['featured', 'newest', 'price_asc', 'price_desc'])
    .optional()
    .default('featured'),
  inStock: z.boolean().optional().default(false),
  page: z.number().int().min(1).optional().default(1),
})

export const Route = createFileRoute('/products/')({
  validateSearch: productsSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(categoriesQueryOptions()),
      context.queryClient.ensureQueryData(
        productsQueryOptions({
          categorySlug: deps.category,
          sort: deps.sort,
          inStockOnly: deps.inStock,
          page: deps.page,
        }),
      ),
    ])
  },
  head: () => ({
    meta: [
      { title: 'Products | NexCart' },
      {
        name: 'description',
        content:
          'Explore the NexCart product catalog — audio, wearables, accessories, and smart home tech.',
      },
    ],
  }),
  pendingComponent: () => (
    <section className="mx-auto w-full max-w-6xl px-4 py-12">
      <ProductGridSkeleton count={8} />
    </section>
  ),
  component: ProductsPage,
})

function ProductsPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/products/' })
  const viewMode = useStore(catalogStore, (state) => state.viewMode)

  const { data: categories } = useSuspenseQuery(categoriesQueryOptions())
  const { data: catalog } = useSuspenseQuery(
    productsQueryOptions({
      categorySlug: search.category,
      sort: search.sort,
      inStockOnly: search.inStock,
      page: search.page,
    }),
  )

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">
          {catalog.activeCategory
            ? catalog.activeCategory.name
            : 'All Products'}
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {catalog.activeCategory?.description ??
            'Curated hardware and everyday tech essentials with live stock visibility.'}
        </p>
      </div>

      <CatalogToolbar
        categories={categories}
        activeCategorySlug={search.category}
        sort={search.sort}
        inStockOnly={search.inStock}
        totalCount={catalog.total}
        onCategoryChange={(slug) =>
          void navigate({
            search: (prev) => ({ ...prev, category: slug, page: 1 }),
          })
        }
        onSortChange={(sort) =>
          void navigate({
            search: (prev) => ({ ...prev, sort, page: 1 }),
          })
        }
        onInStockChange={(inStock) =>
          void navigate({
            search: (prev) => ({ ...prev, inStock, page: 1 }),
          })
        }
      />

      {catalog.items.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-zinc-300 p-12 text-center dark:border-zinc-700">
          <p className="text-base font-medium">No matching products found</p>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Try clearing your filters or run <code>pnpm db:seed</code> to
            populate the catalog.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() =>
              void navigate({
                search: {
                  category: undefined,
                  sort: 'featured',
                  inStock: false,
                  page: 1,
                },
              })
            }
          >
            Reset filters
          </Button>
        </div>
      ) : (
        <div
          className={
            viewMode === 'list'
              ? 'mt-8 flex flex-col gap-4'
              : 'mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4'
          }
        >
          {catalog.items.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              viewMode={viewMode}
            />
          ))}
        </div>
      )}

      {catalog.totalPages > 1 ? (
        <div className="mt-10 flex items-center justify-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={catalog.page <= 1}
            onClick={() =>
              void navigate({
                search: (prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }),
              })
            }
          >
            Previous
          </Button>
          <span className="text-sm text-zinc-600 dark:text-zinc-400">
            Page {catalog.page} of {catalog.totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={catalog.page >= catalog.totalPages}
            onClick={() =>
              void navigate({
                search: (prev) => ({
                  ...prev,
                  page: Math.min(catalog.totalPages, prev.page + 1),
                }),
              })
            }
          >
            Next
          </Button>
        </div>
      ) : null}
    </section>
  )
}
