import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { Badge, Button, Card } from '@nexcart/ui'
import { ProductCard } from '../features/catalog/components/product-card'
import { ProductGridSkeleton } from '../features/catalog/components/product-grid-skeleton'
import {
  categoriesQueryOptions,
  featuredProductsQueryOptions,
} from '../features/catalog/queries'

export const Route = createFileRoute('/')({
  loader: async ({ context }) => {
    await Promise.allSettled([
      context.queryClient.ensureQueryData(categoriesQueryOptions()),
      context.queryClient.ensureQueryData(featuredProductsQueryOptions()),
    ])
  },
  component: HomePage,
})

function HomePage() {
  const { data: categories, isLoading: categoriesLoading } = useQuery(
    categoriesQueryOptions(),
  )
  const { data: featured, isLoading: featuredLoading } = useQuery(
    featuredProductsQueryOptions(),
  )

  return (
    <div className="mx-auto w-full max-w-6xl space-y-16 px-4 py-14">
      <section className="rounded-2xl border border-zinc-200 bg-gradient-to-br from-zinc-50 via-white to-zinc-100 p-8 sm:p-12 dark:border-zinc-800 dark:from-zinc-900 dark:via-zinc-950 dark:to-zinc-900">
        <Badge variant="secondary">Next-generation e-commerce</Badge>

        <h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
          Precision hardware, built for modern workflows.
        </h1>

        <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-600 dark:text-zinc-300">
          Explore curated audio, titanium wearables, mechanical keyboards, and
          connected workspace essentials — powered by TanStack Start, Drizzle
          ORM, and PostgreSQL.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/products">
              Shop Catalog
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/auth/sign-up">Create Account</Link>
          </Button>
        </div>
      </section>

      <section aria-labelledby="categories-heading">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="categories-heading"
              className="text-2xl font-semibold tracking-tight"
            >
              Shop by Category
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Browse collections tailored to your desk, studio, and daily carry.
            </p>
          </div>
          <Link
            to="/products"
            className="text-sm font-medium text-zinc-900 hover:underline dark:text-zinc-100"
          >
            View all
          </Link>
        </div>

        {categoriesLoading ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="h-40 animate-pulse bg-zinc-100 dark:bg-zinc-900" />
            ))}
          </div>
        ) : categories && categories.length > 0 ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((category) => (
              <Link
                key={category.id}
                to="/categories/$slug"
                params={{ slug: category.slug }}
                className="group relative overflow-hidden rounded-xl border border-zinc-200 bg-zinc-900 dark:border-zinc-800"
              >
                {category.imageUrl ? (
                  <img
                    src={category.imageUrl}
                    alt={category.name}
                    loading="lazy"
                    decoding="async"
                    className="h-44 w-full object-cover opacity-75 transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-44 w-full bg-zinc-800" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <p className="text-base font-semibold">{category.name}</p>
                  <p className="text-xs text-zinc-200">
                    {category.productCount}{' '}
                    {category.productCount === 1 ? 'product' : 'products'}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-6 text-sm text-zinc-500">
            Start PostgreSQL and run <code>pnpm db:seed</code> to display
            categories.
          </p>
        )}
      </section>

      <section aria-labelledby="featured-heading">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="featured-heading"
              className="text-2xl font-semibold tracking-tight"
            >
              Featured Products
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Flagship picks ready to ship today.
            </p>
          </div>
          <Link
            to="/products"
            className="text-sm font-medium text-zinc-900 hover:underline dark:text-zinc-100"
          >
            Browse all products
          </Link>
        </div>

        <div className="mt-6">
          {featuredLoading ? (
            <ProductGridSkeleton count={4} />
          ) : featured && featured.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <Card className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No featured products yet. Start Docker Postgres (
              <code>pnpm docker:up</code>), run <code>pnpm db:migrate</code>,
              and seed with <code>pnpm db:seed</code>.
            </Card>
          )}
        </div>
      </section>
    </div>
  )
}
