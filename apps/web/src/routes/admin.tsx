import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router'
import {
  Activity,
  BarChart3,
  Box,
  Command,
  Mail,
  MessageSquare,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Tag,
  Users,
} from 'lucide-react'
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
import { AdminCommandPalette } from '../features/admin/components/command-palette'
import { getSessionFn } from '../features/auth/server'
import { setCommandPaletteOpen } from '../stores/admin-store'

const adminNavItems = [
  { to: '/admin', label: 'Overview', icon: BarChart3, exact: true },
  { to: '/admin/products', label: 'Products', icon: Box, exact: false },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart, exact: false },
  {
    to: '/admin/abandoned-carts',
    label: 'Abandoned Carts',
    icon: Mail,
    exact: false,
  },
  { to: '/admin/coupons', label: 'Coupons', icon: Tag, exact: false },
  { to: '/admin/reviews', label: 'Reviews', icon: MessageSquare, exact: false },
  { to: '/admin/customers', label: 'Customers', icon: Users, exact: false },
  { to: '/admin/ai', label: 'AI Studio', icon: Sparkles, exact: false },
  { to: '/admin/settings', label: 'Settings & CMS', icon: Settings, exact: false },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: Activity, exact: false },
] as const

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
  component: AdminLayout,
})

function AdminLayout() {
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
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      <AdminCommandPalette />

      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                NexCart Admin
              </h1>
              <Badge variant="success">Admin</Badge>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Signed in as {session.user.email}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setCommandPaletteOpen(true)}
          className="gap-2"
        >
          <Command className="h-3.5 w-3.5" />
          Command Palette
          <kbd className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-mono text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            Ctrl+K
          </kbd>
        </Button>
      </div>

      <div className="grid gap-8 lg:grid-cols-5">
        <aside className="lg:col-span-1">
          <nav
            aria-label="Admin navigation"
            className="flex flex-row gap-1 overflow-x-auto pb-2 lg:flex-col lg:pb-0"
          >
            {adminNavItems.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  activeOptions={{ exact: item.exact }}
                  className="inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                  activeProps={{
                    className:
                      'bg-zinc-100 font-medium text-zinc-900 dark:bg-zinc-900 dark:text-white',
                  }}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </aside>

        <div className="lg:col-span-4">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
