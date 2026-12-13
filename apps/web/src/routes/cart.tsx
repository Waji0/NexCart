import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, Bookmark, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { formatPrice } from '@nexcart/core/currency'
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Separator,
} from '@nexcart/ui'
import { CartUpsellStrip } from '../features/cart/components/cart-upsell-strip'
import {
  cartQueryOptions,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from '../features/cart/queries'
import { useMoveToWishlistMutation } from '../features/wishlist/queries'

export const Route = createFileRoute('/cart')({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(cartQueryOptions())
  },
  head: () => ({
    meta: [{ title: 'Shopping Cart | NexCart' }],
  }),
  component: CartPage,
})

function CartPage() {
  const { data: cart } = useQuery(cartQueryOptions())
  const updateQty = useUpdateCartItemMutation()
  const removeItem = useRemoveCartItemMutation()
  const moveToWishlist = useMoveToWishlistMutation()

  const items = cart?.items ?? []
  const subtotal = cart?.subtotalCents ?? 0
  const remaining = cart?.remainingForFreeShippingCents ?? 7500
  const threshold = cart?.freeShippingThresholdCents ?? 7500
  const freeShippingProgress = Math.min(
    100,
    Math.round((subtotal / threshold) * 100),
  )
  const estimatedTax = cart?.estimatedTaxCents ?? 0
  const estimatedShipping =
    subtotal === 0 ? 0 : remaining === 0 ? 0 : 699
  const estimatedTotal = subtotal + estimatedTax + estimatedShipping

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Shopping Cart</h1>

      {items.length === 0 ? (
        <Card className="mt-8 p-12 text-center">
          <ShoppingBag className="mx-auto h-10 w-10 text-zinc-400" />
          <p className="mt-4 text-base font-medium">Your cart is empty</p>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Add products from the catalog to begin checkout.
          </p>
          <Button asChild className="mt-6">
            <Link to="/products">Browse Catalog</Link>
          </Button>
        </Card>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card className="bg-zinc-50/80 p-4 dark:bg-zinc-900/50">
              <p className="text-xs font-medium text-zinc-700 dark:text-zinc-200">
                {remaining === 0
                  ? 'You unlocked FREE Standard Shipping!'
                  : `Add ${formatPrice(remaining)} more to unlock FREE Standard Shipping.`}
              </p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${freeShippingProgress}%` }}
                />
              </div>
            </Card>

            {items.map((item) => (
              <Card key={item.id} className="p-4">
                <div className="flex flex-col gap-4 sm:flex-row">
                  <Link
                    to="/products/$slug"
                    params={{ slug: item.productSlug }}
                    className="h-24 w-24 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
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
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <Link
                          to="/products/$slug"
                          params={{ slug: item.productSlug }}
                          className="text-base font-semibold hover:underline"
                        >
                          {item.productTitle}
                        </Link>
                        <p className="text-sm text-zinc-500 dark:text-zinc-400">
                          {item.variantTitle} · SKU: {item.sku}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => moveToWishlist.mutate(item.id)}
                          className="inline-flex items-center gap-1 text-xs text-zinc-500 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100"
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                          Save for later
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem.mutate(item.id)}
                          aria-label={`Remove ${item.productTitle}`}
                          className="text-zinc-400 transition-colors hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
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
                          className="p-2 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="min-w-8 text-center text-sm font-medium">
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
                          className="p-2 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="text-right">
                        <p className="text-base font-semibold">
                          {formatPrice(item.lineTotalCents)}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {formatPrice(item.unitPriceCents)} each
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            ))}

            <CartUpsellStrip remainingForFreeShippingCents={remaining} />
          </div>

          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">
                  Subtotal ({cart?.itemCount ?? 0} items)
                </span>
                <span className="font-medium">{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">
                  Estimated Shipping
                </span>
                <span className="font-medium">
                  {estimatedShipping === 0
                    ? 'Free'
                    : formatPrice(estimatedShipping)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">
                  Estimated Tax (8%)
                </span>
                <span className="font-medium">{formatPrice(estimatedTax)}</span>
              </div>
              <Separator />
              <div className="flex justify-between text-base font-semibold">
                <span>Estimated Total</span>
                <span>{formatPrice(estimatedTotal)}</span>
              </div>
            </CardContent>
            <CardFooter className="flex flex-col gap-2">
              <Button asChild size="lg" className="w-full">
                <Link to="/checkout">
                  Checkout
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link to="/products">Continue Shopping</Link>
              </Button>
              <p className="pt-1 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
                Express Checkout available via Apple Pay, Google Pay &amp; Link
              </p>
            </CardFooter>
          </Card>
        </div>
      )}
    </section>
  )
}
