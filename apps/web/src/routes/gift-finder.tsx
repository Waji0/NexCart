import { useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
  Check,
  Gift,
  Share2,
  ShoppingBag,
  Sparkles,
} from 'lucide-react'
import { z } from 'zod'
import { formatPrice } from '@nexcart/core/currency'
import { Badge, Button, Card, CardContent, cn } from '@nexcart/ui'
import { findGiftsFn } from '../features/ai/server'
import { useAddToCartMutation } from '../features/cart/queries'
import { addToast } from '../stores/ui-store'

const giftFinderSearchSchema = z.object({
  recipient: z.string().optional(),
  vibe: z.string().optional(),
  budget: z.number().optional(),
  occasion: z.string().optional(),
})

const RECIPIENTS = [
  'Partner',
  'Remote Developer',
  'Fitness Fan',
  'Minimalist',
  'Frequent Traveler',
  'Tech Enthusiast',
] as const

const VIBES = [
  'Audio & Focus',
  'Workspace Upgrade',
  'Active & Wellness',
  'Cozy Smart Home',
  'Everyday Carry',
  'Luxury Tech',
] as const

const BUDGETS: Array<{ label: string; value: number | null }> = [
  { label: 'Under $50', value: 50 },
  { label: 'Under $100', value: 100 },
  { label: 'Under $200', value: 200 },
  { label: 'Under $500', value: 500 },
  { label: 'Any Budget', value: null },
]

export const Route = createFileRoute('/gift-finder')({
  validateSearch: giftFinderSearchSchema,
  head: () => ({
    meta: [
      { title: 'AI Gift Finder | NexCart' },
      {
        name: 'description',
        content:
          'Answer 3 quick questions and let NexCart AI curate a personalized, shareable gift list.',
      },
    ],
  }),
  component: GiftFinderPage,
})

function GiftFinderPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/gift-finder' })
  const addToCart = useAddToCartMutation()

  const [recipient, setRecipient] = useState(search.recipient ?? 'Remote Developer')
  const [vibe, setVibe] = useState(search.vibe ?? 'Workspace Upgrade')
  const [budget, setBudget] = useState<number | null>(search.budget ?? 200)
  const [occasion, setOccasion] = useState(search.occasion ?? '')
  const [copied, setCopied] = useState(false)

  const giftMutation = useMutation({
    mutationFn: (vars: {
      recipient: string
      vibe: string
      maxBudgetDollars: number | null
      occasion: string
    }) => findGiftsFn({ data: vars }),
  })

  useEffect(() => {
    if (search.recipient && search.vibe && !giftMutation.data && !giftMutation.isPending) {
      giftMutation.mutate({
        recipient: search.recipient,
        vibe: search.vibe,
        maxBudgetDollars: search.budget ?? null,
        occasion: search.occasion ?? '',
      })
    }
    // Only auto-run once when arriving via a shared link
  }, [])

  function handleCurate() {
    void navigate({
      search: {
        recipient,
        vibe,
        budget: budget ?? undefined,
        occasion: occasion.trim() || undefined,
      },
      replace: true,
    })

    giftMutation.mutate({
      recipient,
      vibe,
      maxBudgetDollars: budget,
      occasion: occasion.trim(),
    })
  }

  async function handleCopyShareLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      addToast({
        title: 'Gift board link copied',
        description: 'Share this curated gift list with anyone.',
        variant: 'success',
      })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      addToast({
        title: 'Could not copy link',
        description: 'Copy the URL directly from your browser address bar.',
        variant: 'destructive',
      })
    }
  }

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-12">
      <div className="max-w-2xl">
        <Badge variant="secondary" className="mb-3 gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          NexCart AI Concierge
        </Badge>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          AI Gift Finder
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Pick who you&apos;re shopping for, their vibe, and your budget — our
          AI concierge will build a curated, shareable gift board in seconds.
        </p>
      </div>

      <Card className="mt-8">
        <CardContent className="space-y-6 p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              1. Who is it for?
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {RECIPIENTS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setRecipient(item)}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-sm transition-colors',
                    recipient === item
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                      : 'border-zinc-200 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-900',
                  )}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              2. What&apos;s their vibe or interest?
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {VIBES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setVibe(item)}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-sm transition-colors',
                    vibe === item
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                      : 'border-zinc-200 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-900',
                  )}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                3. Budget
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {BUDGETS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setBudget(opt.value)}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                      budget === opt.value
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-zinc-200 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-900',
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="gift-occasion"
                className="text-xs font-semibold uppercase tracking-wider text-zinc-500"
              >
                Occasion (Optional)
              </label>
              <input
                id="gift-occasion"
                type="text"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                placeholder="Birthday, Anniversary, Holiday..."
                className="mt-2.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              type="button"
              size="lg"
              disabled={giftMutation.isPending}
              onClick={handleCurate}
            >
              <Gift className="h-4 w-4" />
              {giftMutation.isPending
                ? 'Curating gifts...'
                : 'Generate Gift Board'}
            </Button>

            {giftMutation.data ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => void handleCopyShareLink()}
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
                {copied ? 'Link Copied' : 'Share Gift Board'}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {giftMutation.data ? (
        <div className="mt-10 space-y-6">
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-6 dark:border-amber-900/40 dark:bg-amber-950/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold tracking-tight">
                {giftMutation.data.headline}
              </h2>
              <Badge variant="outline" className="text-[11px]">
                {giftMutation.data.mode === 'local'
                  ? 'Local Catalog AI'
                  : `TanStack AI · ${giftMutation.data.mode}`}
              </Badge>
            </div>
            <p className="mt-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
              {giftMutation.data.curatorNote}
            </p>
          </div>

          {giftMutation.data.products.length === 0 ? (
            <Card className="p-8 text-center text-sm text-zinc-500">
              No in-stock matches found for that budget — try increasing the
              budget or choosing another vibe.
            </Card>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {giftMutation.data.products.map((product) => (
                <Card key={product.id} className="flex flex-col overflow-hidden">
                  <Link
                    to="/products/$slug"
                    params={{ slug: product.slug }}
                    className="block aspect-4/3 bg-zinc-100 dark:bg-zinc-900"
                  >
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.title}
                        className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                    ) : null}
                  </Link>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <p className="text-xs text-zinc-500">
                        {product.brand ?? 'NexCart'}
                      </p>
                      <Link
                        to="/products/$slug"
                        params={{ slug: product.slug }}
                        className="mt-1 block font-semibold hover:underline"
                      >
                        {product.title}
                      </Link>
                      {product.shortDescription ? (
                        <p className="mt-1.5 line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">
                          {product.shortDescription}
                        </p>
                      ) : null}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2">
                      <span className="text-base font-semibold">
                        {formatPrice(product.basePriceCents, product.currency)}
                      </span>
                      {product.inStock && product.defaultVariantId ? (
                        <Button
                          type="button"
                          size="sm"
                          disabled={addToCart.isPending}
                          onClick={() => {
                            if (!product.defaultVariantId) return
                            addToCart.mutate({
                              productId: product.id,
                              variantId: product.defaultVariantId,
                              quantity: 1,
                            })
                          }}
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          Add to Cart
                        </Button>
                      ) : (
                        <Badge variant="outline">Out of stock</Badge>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </section>
  )
}
