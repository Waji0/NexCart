import { useSuspenseQuery } from '@tanstack/react-query'
import { useStore } from '@tanstack/react-store'
import {
  createFileRoute,
  Link,
  notFound,
  useNavigate,
} from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { z } from 'zod'
import { CatalogToolbar } from '../../features/catalog/components/catalog-toolbar'
import { ProductCard } from '../../features/catalog/components/product-card'
import { ProductGridSkeleton } from '../../features/catalog/components/product-grid-skeleton'
import {
  categoriesQueryOptions,
  productsQueryOptions,
} from '../../features/catalog/queries'
import { catalogStore } from '../../stores/catalog-store'

const categorySearchSchema = z.object({
  sort: z
    .enum(['featured', 'newest', 'price_asc', 'price_desc'])
    .optional()
    .default('featured'),
  inStock: z.boolean().optional().default(false),
  page: z.number().int().min(1).optional().default(1),
})

export const Route = createFileRoute('/categories/$slug')({
  validateSearch: categorySearchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, params, deps }) => {
    const [, catalog] = await Promise.all([
      context.queryClient.ensureQueryData(categoriesQueryOptions()),
      context.queryClient.ensureQueryData(
        productsQueryOptions({
          categorySlug: params.slug,
          sort: deps.sort,
          inStockOnly: deps.inStock,
          page: deps.page,
        }),
      ),
    ])

    if (!catalog.activeCategory) {
      throw notFound()
    }

    return { category: catalog.activeCategory }
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData?.category
          ? `${loaderData.category.name} | NexCart`
          : 'Category | NexCart',
      },
      {
        name: 'description',
        content:
          loaderData?.category.description ??
          'Browse curated products by category on NexCart.',
      },
    ],
  }),
  pendingComponent: () => (
    <section className="mx-auto w-full max-w-6xl px-4 py-12">
      <ProductGridSkeleton count={4} />
    </section>
  ),
  component: CategoryPage,
})

function CategoryPage() {
  const { slug } = Route.useParams()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/categories/$slug' })
  const viewMode = useStore(catalogStore, (state) => state.viewMode)

  const { data: categories } = useSuspenseQuery(categoriesQueryOptions())
  const { data: catalog } = useSuspenseQuery(
    productsQueryOptions({
      categorySlug: slug,
      sort: search.sort,
      inStockOnly: search.inStock,
      page: search.page,
    }),
  )

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12">
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex items-center gap-1.5 text-sm text-zinc-500 dark:text-zinc-400"
      >
        <Link to="/" className="hover:text-zinc-900 dark:hover:text-zinc-100">
          Home
        </Link>
        <ChevronRight className="h-4 w-4" />
        <Link
          to="/products"
          className="hover:text-zinc-900 dark:hover:text-zinc-100"
        >
          Products
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span className="font-medium text-zinc-900 dark:text-zinc-100">
          {catalog.activeCategory?.name}
        </span>
      </nav>

      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">
          {catalog.activeCategory?.name}
        </h1>
        {catalog.activeCategory?.description ? (
          <p className="mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
            {catalog.activeCategory.description}
          </p>
        ) : null}
      </div>

      <CatalogToolbar
        categories={categories}
        activeCategorySlug={slug}
        sort={search.sort}
        inStockOnly={search.inStock}
        totalCount={catalog.total}
        hideCategoryPills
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
          <p className="text-base font-medium">
            No products in this category right now
          </p>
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
    </section>
  )
}
