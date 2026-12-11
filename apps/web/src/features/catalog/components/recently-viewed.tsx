import { useEffect } from 'react'
import { useStore } from '@tanstack/react-store'
import { Link } from '@tanstack/react-router'
import { formatPrice } from '@nexcart/core/currency'
import { Card } from '@nexcart/ui'
import {
  hydrateRecentlyViewed,
  recentlyViewedStore,
} from '../../../stores/recently-viewed-store'

export function RecentlyViewedSection({
  excludeProductId,
}: {
  excludeProductId?: string
}) {
  const items = useStore(recentlyViewedStore, (state) => state.items)

  useEffect(() => {
    hydrateRecentlyViewed()
  }, [])

  const visible = excludeProductId
    ? items.filter((item) => item.id !== excludeProductId)
    : items

  if (visible.length === 0) return null

  return (
    <section aria-labelledby="recently-viewed-heading" className="space-y-4">
      <h2
        id="recently-viewed-heading"
        className="text-xl font-semibold tracking-tight"
      >
        Recently Viewed
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {visible.slice(0, 4).map((item) => (
          <Card key={item.id} className="overflow-hidden">
            <Link
              to="/products/$slug"
              params={{ slug: item.slug }}
              className="block aspect-4/3 bg-zinc-100 dark:bg-zinc-900"
            >
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : null}
            </Link>
            <div className="p-3">
              <Link
                to="/products/$slug"
                params={{ slug: item.slug }}
                className="line-clamp-1 text-sm font-medium hover:underline"
              >
                {item.title}
              </Link>
              <p className="mt-1 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {formatPrice(item.priceCents, item.currency)}
              </p>
            </div>
          </Card>
        ))}
      </div>
    </section>
  )
}
