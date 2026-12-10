import { Link } from '@tanstack/react-router'
import { Button } from '@nexcart/ui'

export function DefaultNotFoundComponent() {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
        404 — Not Found
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">
        Page not found
      </h1>
      <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
        The page you are looking for does not exist or may have been moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Button asChild>
          <Link to="/">Back to home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/products">Browse products</Link>
        </Button>
      </div>
    </section>
  )
}
