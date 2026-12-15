import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useNavigate,
} from '@tanstack/react-router'
import {
  Award,
  Heart,
  LogOut,
  MapPin,
  Package,
  Shield,
  User,
} from 'lucide-react'
import { isAdminRole } from '@nexcart/core/roles'
import { Badge, Button } from '@nexcart/ui'
import { getSessionFn } from '../features/auth/server'
import { signOut } from '../lib/auth-client'
import { addToast } from '../stores/ui-store'

const accountNavItems = [
  { to: '/account', label: 'Profile', icon: User, exact: true },
  { to: '/account/orders', label: 'Orders', icon: Package, exact: false },
  { to: '/account/addresses', label: 'Addresses', icon: MapPin, exact: false },
  { to: '/account/wishlist', label: 'Wishlist', icon: Heart, exact: false },
  {
    to: '/account/rewards',
    label: 'Rewards & Referrals',
    icon: Award,
    exact: false,
  },
] as const

export const Route = createFileRoute('/account')({
  beforeLoad: async () => {
    const session = await getSessionFn()
    if (!session) {
      throw redirect({
        to: '/auth/sign-in',
        search: { redirect: '/account' },
      })
    }
    return { session }
  },
  component: AccountLayout,
})

function AccountLayout() {
  const { session } = Route.useRouteContext()
  const navigate = useNavigate()

  async function handleSignOut() {
    await signOut()
    addToast({
      title: 'Signed out',
      description: 'You have been signed out of NexCart.',
    })
    await navigate({ to: '/' })
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-6 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-3xl font-semibold tracking-tight">
              My Account
            </h1>
            <Badge variant="secondary" className="capitalize">
              {session.user.role}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {session.user.name} · {session.user.email}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdminRole(session.user.role) ? (
            <Button asChild variant="secondary" size="sm">
              <Link to="/admin">
                <Shield className="h-4 w-4" />
                Admin Dashboard
              </Link>
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSignOut}
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-4">
        <aside className="lg:col-span-1">
          <nav
            aria-label="Account navigation"
            className="flex flex-row gap-1 overflow-x-auto pb-2 lg:flex-col lg:pb-0"
          >
            {accountNavItems.map((item) => {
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

        <div className="lg:col-span-3">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
