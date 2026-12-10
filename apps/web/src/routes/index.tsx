import { createFileRoute, Link } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function HomePage() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-16">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-zinc-500">
        Next-generation e-commerce
      </p>

      <h1 className="mt-4 text-4xl font-semibold tracking-tight">NexCart</h1>

      <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-600 dark:text-zinc-300">
        A type-safe, AI-ready commerce platform built with TanStack Start,
        TanStack Router, TanStack Query, Drizzle ORM, PostgreSQL + pgvector, and
        Tailwind CSS v4.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          to="/products"
          className="inline-flex items-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Browse Products
        </Link>
      </div>

      <div className="mt-10 rounded-xl border border-zinc-200 p-6 dark:border-zinc-800">
        <h2 className="text-lg font-medium">Phase 0 — Architecture Ready</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Monorepo structure, TanStack Start app, shared packages, Drizzle ORM
          schema, and Docker PostgreSQL + pgvector setup are initialized.
        </p>
      </div>
    </section>
  )
}
