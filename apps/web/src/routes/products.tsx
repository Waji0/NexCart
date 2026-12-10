import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/products')({
  component: ProductsPage,
})

function ProductsPage() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Products</h1>

      <p className="mt-4 text-zinc-600 dark:text-zinc-300">
        Product catalog will appear here in Phase 2 once connected to Drizzle
        ORM and TanStack Query.
      </p>

      <div className="mt-8 rounded-xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
        <p className="text-sm text-zinc-500">
          No products rendered yet — database schema &amp; seed scripts are ready
          in <code>@nexcart/db</code>.
        </p>
      </div>
    </section>
  )
}
