import { createFileRoute, Link } from '@tanstack/react-router'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@nexcart/ui'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function HomePage() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-16">
      <Badge variant="secondary">Next-generation e-commerce</Badge>

      <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
        NexCart
      </h1>

      <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-600 dark:text-zinc-300">
        A type-safe, AI-ready commerce platform built with TanStack Start,
        TanStack Router, TanStack Query, TanStack Store, TanStack Form, Better
        Auth, Drizzle ORM, PostgreSQL + pgvector, and Tailwind CSS v4.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild>
          <Link to="/products">Browse Products</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/auth/sign-up">Create Account</Link>
        </Button>
      </div>

      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Design System &amp; Theme</CardTitle>
            <CardDescription>
              Shared @nexcart/ui primitives + dark mode
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-zinc-600 dark:text-zinc-400">
            Powered by Tailwind CSS v4, Radix primitives, and TanStack Store for
            zero-flash theme persistence and toast notifications.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Better Auth &amp; RBAC</CardTitle>
            <CardDescription>
              Session security + protected routes
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-zinc-600 dark:text-zinc-400">
            Email/password auth backed by PostgreSQL + Drizzle ORM, with
            server-verified customer and admin route protection.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Catalog Coming Next</CardTitle>
            <CardDescription>Phase 2 — Product Catalog MVP</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-zinc-600 dark:text-zinc-400">
            Server-rendered product pages, variants, inventory status, SEO
            metadata, and TanStack Query caching.
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
