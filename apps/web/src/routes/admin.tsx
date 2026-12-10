import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { ShieldAlert, ShieldCheck } from 'lucide-react'
import { isAdminRole } from '@nexcart/core/roles'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@nexcart/ui'
import { getSessionFn } from '../features/auth/server'

export const Route = createFileRoute('/admin')({
  beforeLoad: async () => {
    const session = await getSessionFn()
    if (!session) {
      throw redirect({
        to: '/auth/sign-in',
        search: { redirect: '/admin' },
      })
    }
    return {
      session,
      isAuthorized: isAdminRole(session.user.role),
    }
  },
  component: AdminPage,
})

function AdminPage() {
  const { session, isAuthorized } = Route.useRouteContext()

  if (!isAuthorized) {
    return (
      <section className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-4 py-16">
        <Card className="w-full">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <CardTitle>403 — Access Denied</CardTitle>
            <CardDescription>
              You do not have administrator permissions to view this area.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-zinc-600 dark:text-zinc-400">
            Signed in as <strong>{session.user.email}</strong> (role:{' '}
            <code>{session.user.role}</code>).
          </CardContent>
          <CardFooter className="flex gap-3">
            <Button asChild>
              <Link to="/">Back to Storefront</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/account">My Account</Link>
            </Button>
          </CardFooter>
        </Card>
      </section>
    )
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              Admin Dashboard
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Role-based access control verified for {session.user.email}.
            </p>
          </div>
        </div>
        <Badge variant="success">Admin</Badge>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Products &amp; Inventory</CardTitle>
            <CardDescription>Catalog CRUD coming in Phase 6</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-zinc-600 dark:text-zinc-400">
            TanStack Table, multi-variant SKU stock tracking, and CSV
            import/export.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Orders &amp; Coupons</CardTitle>
            <CardDescription>Order ops coming in Phase 6</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-zinc-600 dark:text-zinc-400">
            Order status updates, refunds, and promotional discount codes.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Analytics &amp; AI Insights</CardTitle>
            <CardDescription>Charts &amp; AI in Phases 6–7</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-zinc-600 dark:text-zinc-400">
            Revenue charts, conversion metrics, audit logs, and natural-language
            admin queries.
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
