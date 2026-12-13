import { useHotkey } from '@tanstack/react-hotkeys'
import { useQuery } from '@tanstack/react-query'
import { useStore } from '@tanstack/react-store'
import { Link } from '@tanstack/react-router'
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react'
import { formatPrice } from '@nexcart/core/currency'
import { Button, Separator } from '@nexcart/ui'
import { cartStore, closeCartDrawer } from '../../../stores/cart-store'
import {
  cartQueryOptions,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from '../queries'
import { CartUpsellStrip } from './cart-upsell-strip'

export function CartDrawer() {
  const isOpen = useStore(cartStore, (state) => state.isDrawerOpen)
  const { data: cart } = useQuery(cartQueryOptions())
  const updateQty = useUpdateCartItemMutation()
  const removeItem = useRemoveCartItemMutation()

  useHotkey(
    'Escape',
    () => {
      closeCartDrawer()
    },
    { enabled: isOpen, ignoreInputs: false },
  )

  if (!isOpen) return null

  const items = cart?.items ?? []
  const subtotal = cart?.subtotalCents ?? 0
  const remaining = cart?.remainingForFreeShippingCents ?? 7500
  const threshold = cart?.freeShippingThresholdCents ?? 7500
  const progressPct = Math.min(100, Math.round((subtotal / threshold) * 100))

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={closeCartDrawer}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5" />
            <h2 className="text-base font-semibold">
              Your Cart ({cart?.itemCount ?? 0})
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={closeCartDrawer}
            aria-label="Close cart"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {items.length > 0 ? (
          <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900/50">
            <p className="text-xs text-zinc-600 dark:text-zinc-300">
              {remaining === 0
                ? 'You unlocked free Standard Shipping!'
                : `Add ${formatPrice(remaining)} more for free Standard Shipping.`}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        ) : null}

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-10 w-10 text-zinc-300 dark:text-zinc-700" />
              <p className="mt-4 text-sm font-medium">Your cart is empty</p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Browse the catalog to add products to your cart.
              </p>
              <Button
                asChild
                size="sm"
                className="mt-5"
                onClick={closeCartDrawer}
              >
                <Link to="/products">Explore Products</Link>
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {items.map((item) => (
                <li key={item.id} className="flex gap-4 py-4">
                  <Link
                    to="/products/$slug"
                    params={{ slug: item.productSlug }}
                    onClick={closeCartDrawer}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.productTitle}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </Link>

                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          to="/products/$slug"
                          params={{ slug: item.productSlug }}
                          onClick={closeCartDrawer}
                          className="text-sm font-medium hover:underline"
                        >
                          {item.productTitle}
                        </Link>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {item.variantTitle}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem.mutate(item.id)}
                        aria-label={`Remove ${item.productTitle}`}
                        className="text-zinc-400 transition-colors hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() =>
                            updateQty.mutate({
                              cartItemId: item.id,
                              quantity: item.quantity - 1,
                            })
                          }
                          className="p-1.5 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-7 text-center text-xs font-medium">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() =>
                            updateQty.mutate({
                              cartItemId: item.id,
                              quantity: item.quantity + 1,
                            })
                          }
                          className="p-1.5 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="text-sm font-semibold">
                        {formatPrice(item.lineTotalCents)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {items.length > 0 ? (
            <CartUpsellStrip
              remainingForFreeShippingCents={remaining}
              onNavigate={closeCartDrawer}
            />
          ) : null}
        </div>

        {items.length > 0 ? (
          <div className="border-t border-zinc-200 p-5 dark:border-zinc-800">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">
                  Subtotal
                </span>
                <span className="font-semibold">{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span>Estimated tax</span>
                <span>{formatPrice(cart?.estimatedTaxCents ?? 0)}</span>
              </div>
            </div>

            <Separator className="my-4" />

            <div className="flex flex-col gap-2">
              <Button asChild size="lg" onClick={closeCartDrawer}>
                <Link to="/checkout">Proceed to Checkout</Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                onClick={closeCartDrawer}
              >
                <Link to="/cart">View Full Cart</Link>
              </Button>
              <p className="pt-1 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
                Express checkout supported: Apple Pay · Google Pay · Link
              </p>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  )
}
