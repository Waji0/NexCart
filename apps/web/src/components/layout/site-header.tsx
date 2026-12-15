import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useStore } from '@tanstack/react-store'
import { Link, useNavigate } from '@tanstack/react-router'
import { Menu, Shield, ShoppingBag, Sparkles, User, X } from 'lucide-react'
import { isAdminRole } from '@nexcart/core/roles'
import { Button } from '@nexcart/ui'
import { cartQueryOptions } from '../../features/cart/queries'
import { getActiveBannersFn } from '../../features/ops/server'
import { HeaderSearch } from '../../features/search/components/header-search'
import { signOut, useSession } from '../../lib/auth-client'
import { openAiAssistant } from '../../stores/ai-store'
import { openCartDrawer } from '../../stores/cart-store'
import {
  currencyStore,
  hydrateDisplayCurrency,
  setDisplayCurrency,
  SUPPORTED_CURRENCIES,
} from '../../stores/currency-store'
import type { DisplayCurrency } from '../../stores/currency-store'
import { addToast, setMobileNavOpen, uiStore } from '../../stores/ui-store'
import { ThemeToggle } from '../theme/theme-toggle'

const navItems = [
  { to: '/', label: 'Home' },
  { to: '/products', label: 'Products' },
  { to: '/search', label: 'Search' },
  { to: '/gift-finder', label: 'Gift Finder' },
] as const

export function SiteHeader() {
  const { data: sessionData, isPending } = useSession()
  const { data: cart } = useQuery(cartQueryOptions())
  const { data: activeBanners = [] } = useQuery({
    queryKey: ['ops', 'banners', 'active'],
    queryFn: () => getActiveBannersFn(),
    staleTime: 60_000,
  })
  const topBanner = activeBanners[0] ?? null
  const displayCurrency = useStore(currencyStore, (state) => state.currency)
  const mobileNavOpen = useStore(uiStore, (state) => state.mobileNavOpen)

  useEffect(() => {
    hydrateDisplayCurrency()
  }, [])
  const navigate = useNavigate()
  const cartCount = cart?.itemCount ?? 0

  const user = sessionData?.user as
    | { name: string; email: string; role?: string }
    | undefined
  const isAdmin = isAdminRole(user?.role)

  async function handleSignOut() {
    await signOut()
    setMobileNavOpen(false)
    addToast({
      title: 'Signed out',
      description: 'See you next time!',
    })
    await navigate({ to: '/' })
  }

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/85 backdrop-blur dark:border-zinc-800/80 dark:bg-zinc-950/85">
      {topBanner ? (
        <div className="bg-zinc-900 px-4 py-1.5 text-center text-xs text-white dark:bg-zinc-100 dark:text-zinc-900">
          <span>{topBanner.title}</span>
          {topBanner.ctaLabel && topBanner.ctaHref ? (
            <Link
              to={topBanner.ctaHref}
              className="ml-2 font-semibold underline underline-offset-2"
            >
              {topBanner.ctaLabel} →
            </Link>
          ) : null}
        </div>
      ) : null}
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4">
        <div className="flex items-center gap-8">
          <Link to="/" className="text-lg font-semibold tracking-tight">
            NexCart
          </Link>

          <nav
            className="hidden items-center gap-6 md:flex"
            aria-label="Main navigation"
          >
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="text-sm text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                activeProps={{
                  className: 'font-medium text-zinc-900 dark:text-white',
                }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <HeaderSearch />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openAiAssistant}
            className="hidden gap-1.5 sm:inline-flex"
            aria-label="Open NexCart AI Assistant"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Ask AI
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="relative"
            onClick={openCartDrawer}
            aria-label={`Open shopping cart (${cartCount} items)`}
          >
            <ShoppingBag className="h-4 w-4" />
            {cartCount > 0 ? (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-900 px-1 text-[10px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
                {cartCount}
              </span>
            ) : null}
          </Button>

          <select
            aria-label="Select display currency"
            value={displayCurrency}
            onChange={(e) =>
              setDisplayCurrency(e.target.value as DisplayCurrency)
            }
            className="hidden h-8 rounded-md border border-zinc-200 bg-transparent px-1.5 text-xs font-medium text-zinc-700 sm:block dark:border-zinc-800 dark:text-zinc-300"
          >
            {SUPPORTED_CURRENCIES.map((code) => (
              <option
                key={code}
                value={code}
                className="bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100"
              >
                {code}
              </option>
            ))}
          </select>

          <ThemeToggle />

          <div className="hidden items-center gap-2 md:flex">
            {isPending ? null : user ? (
              <>
                {isAdmin ? (
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/admin">
                      <Shield className="h-4 w-4" />
                      Admin
                    </Link>
                  </Button>
                ) : null}
                <Button asChild variant="ghost" size="sm">
                  <Link to="/account">
                    <User className="h-4 w-4" />
                    {user.name}
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSignOut}
                >
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/auth/sign-in">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/auth/sign-up">Sign up</Link>
                </Button>
              </>
            )}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
          >
            {mobileNavOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>
        </div>
      </div>

      {mobileNavOpen ? (
        <div className="border-t border-zinc-200 bg-white px-4 py-4 md:hidden dark:border-zinc-800 dark:bg-zinc-950">
          <nav className="flex flex-col gap-3" aria-label="Mobile navigation">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileNavOpen(false)}
                className="text-sm text-zinc-700 dark:text-zinc-200"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
              {user ? (
                <>
                  <Link
                    to="/account"
                    onClick={() => setMobileNavOpen(false)}
                    className="text-sm font-medium"
                  >
                    Account ({user.name})
                  </Link>
                  {isAdmin ? (
                    <Link
                      to="/admin"
                      onClick={() => setMobileNavOpen(false)}
                      className="text-sm font-medium"
                    >
                      Admin Dashboard
                    </Link>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSignOut}
                  >
                    Sign out
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="outline" size="sm">
                    <Link
                      to="/auth/sign-in"
                      onClick={() => setMobileNavOpen(false)}
                    >
                      Sign in
                    </Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link
                      to="/auth/sign-up"
                      onClick={() => setMobileNavOpen(false)}
                    >
                      Sign up
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  )
}
