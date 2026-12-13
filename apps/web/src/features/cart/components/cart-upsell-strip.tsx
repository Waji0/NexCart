import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Plus, Sparkles } from 'lucide-react'
import { formatPrice } from '@nexcart/core/currency'
import { Button } from '@nexcart/ui'
import { cartUpsellsQueryOptions, useAddToCartMutation } from '../queries'

export function CartUpsellStrip({
  remainingForFreeShippingCents,
  onNavigate,
}: {
  remainingForFreeShippingCents: number
  onNavigate?: () => void
}) {
  const { data: upsells = [] } = useQuery(cartUpsellsQueryOptions())
  const addToCart = useAddToCartMutation()

  if (upsells.length === 0) return null

  return (
    <div className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/50">
      <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
        <Sparkles className="h-3.5 w-3.5 text-amber-500" />
        <span>
          {remainingForFreeShippingCents > 0
            ? `Popular picks to unlock free shipping`
            : 'Frequently bought together'}
        </span>
      </div>

      <ul className="space-y-2.5">
        {upsells.map((item) => (
          <li
            key={item.variantId}
            className="flex items-center gap-3 rounded-lg bg-white p-2 dark:bg-zinc-950"
          >
            <Link
              to="/products/$slug"
              params={{ slug: item.slug }}
              onClick={onNavigate}
              className="h-11 w-11 shrink-0 overflow-hidden rounded-md bg-zinc-100 dark:bg-zinc-900"
            >
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="h-full w-full object-cover"
                />
              ) : null}
            </Link>
            <div className="min-w-0 flex-1">
              <Link
                to="/products/$slug"
                params={{ slug: item.slug }}
                onClick={onNavigate}
                className="block truncate text-xs font-medium hover:underline"
              >
                {item.title}
              </Link>
              <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                {formatPrice(item.priceCents, item.currency)}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs"
              disabled={addToCart.isPending}
              onClick={() =>
                addToCart.mutate({
                  productId: item.productId,
                  variantId: item.variantId,
                  quantity: 1,
                })
              }
            >
              <Plus className="h-3 w-3" />
              Add
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}
