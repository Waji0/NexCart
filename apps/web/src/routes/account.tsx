import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router'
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
import { signOut } from '../lib/auth-client'
import { addToast } from '../stores/ui-store'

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
  component: AccountPage,
})

function AccountPage() {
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
    <section className="mx-auto w-full max-w-4xl px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">My Account</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Manage your profile, addresses, orders, and wishlist.
          </p>
        </div>
        <Badge variant="secondary" className="capitalize">
          {session.user.role}
        </Badge>
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>{session.user.name}</CardTitle>
          <CardDescription>{session.user.email}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-zinc-600 dark:text-zinc-400">
          Your session is active and protected by Better Auth. Address book,
          order history, and wishlist modules will be enabled in Phase 4.
        </CardContent>
        <CardFooter className="flex flex-wrap gap-3">
          {isAdminRole(session.user.role) ? (
            <Button asChild variant="secondary">
              <Link to="/admin">Open Admin Dashboard</Link>
            </Button>
          ) : null}
          <Button type="button" variant="outline" onClick={handleSignOut}>
            Sign out
          </Button>
        </CardFooter>
      </Card>
    </section>
  )
}
