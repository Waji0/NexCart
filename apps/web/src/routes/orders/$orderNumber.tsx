import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { Check, CheckCircle2, Gift, Package, Plus, Sparkles, Truck } from 'lucide-react'
import { z } from 'zod'
import { formatPrice } from '@nexcart/core/currency'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  cn,
  Separator,
} from '@nexcart/ui'
import {
  cartUpsellsQueryOptions,
  useAddToCartMutation,
} from '../../features/cart/queries'
import { getOrderByNumberFn } from '../../features/checkout/server'

const TRACKING_STEPS = [
  { key: 'pending', label: 'Placed' },
  { key: 'paid', label: 'Paid' },
  { key: 'processing', label: 'Processing' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
] as const

const orderSearchSchema = z.object({
  token: z.string().optional(),
  session_id: z.string().optional(),
})

export const Route = createFileRoute('/orders/$orderNumber')({
  validateSearch: orderSearchSchema,
  loaderDeps: ({ search }) => ({ token: search.token }),
  loader: async ({ params, deps }) => {
    const order = await getOrderByNumberFn({
      data: { orderNumber: params.orderNumber, token: deps.token },
    })
    if (!order) {
      throw notFound()
    }
    return { order }
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData?.order
          ? `Order ${loaderData.order.orderNumber} | NexCart`
          : 'Order Confirmation | NexCart',
      },
    ],
  }),
  component: OrderConfirmationPage,
})

function OrderConfirmationPage() {
  const { order } = Route.useLoaderData()
  const { data: postOrderUpsells = [] } = useQuery(cartUpsellsQueryOptions())
  const addToCart = useAddToCartMutation()
  const activeStepIndex = TRACKING_STEPS.findIndex((s) => s.key === order.status)
  const isTerminalCancel =
    order.status === 'cancelled' || order.status === 'refunded'

  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-12">
      <Card>
        <CardHeader>
          <div className="mb-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Order Confirmed</CardTitle>
                <CardDescription>
                  Order #{order.orderNumber} · Placed{' '}
                  {new Date(order.createdAt).toLocaleDateString()}
                </CardDescription>
              </div>
            </div>
            <Badge
              variant={order.status === 'paid' ? 'success' : 'secondary'}
              className="capitalize"
            >
              {order.status}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {!isTerminalCancel ? (
            <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
              <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
                <Truck className="h-4 w-4" />
                Order Tracking
              </h2>
              <ol className="grid grid-cols-5 gap-2">
                {TRACKING_STEPS.map((step, idx) => {
                  const completed =
                    activeStepIndex >= 0 && idx <= activeStepIndex
                  return (
                    <li
                      key={step.key}
                      className="flex flex-col items-center text-center"
                    >
                      <div
                        className={cn(
                          'flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold',
                          completed
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-zinc-300 text-zinc-400 dark:border-zinc-700',
                        )}
                      >
                        {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                      </div>
                      <span className="mt-1.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                        {step.label}
                      </span>
                    </li>
                  )
                })}
              </ol>

              {order.shipment?.trackingNumber ? (
                <p className="mt-4 text-xs text-zinc-600 dark:text-zinc-400">
                  Carrier: <strong>{order.shipment.carrier ?? 'Standard'}</strong>{' '}
                  · Tracking: <code>{order.shipment.trackingNumber}</code>
                </p>
              ) : null}

              {order.events.length > 0 ? (
                <ul className="mt-4 space-y-1.5 border-t border-zinc-200 pt-3 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                  {order.events.map((ev) => (
                    <li key={ev.id} className="flex justify-between gap-2">
                      <span>
                        <strong className="capitalize text-zinc-700 dark:text-zinc-200">
                          {ev.status}
                        </strong>
                        {ev.note ? ` — ${ev.note}` : ''}
                      </span>
                      <span className="shrink-0">
                        {new Date(ev.createdAt).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {order.guestEmail ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              A confirmation receipt has been sent to{' '}
              <strong className="text-zinc-900 dark:text-zinc-100">
                {order.guestEmail}
              </strong>
              .
            </p>
          ) : null}

          <div>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Package className="h-4 w-4" />
              Items Ordered
            </h2>
            <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 px-4 text-sm dark:divide-zinc-800 dark:border-zinc-800">
              {order.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div>
                    <p className="font-medium">{item.productTitle}</p>
                    <p className="text-xs text-zinc-500">
                      {item.variantTitle ? `${item.variantTitle} · ` : ''}Qty:{' '}
                      {item.quantity}
                    </p>
                  </div>
                  <span className="font-medium">
                    {formatPrice(item.totalPriceCents, order.currency)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {order.shippingAddress?.isGift === 'true' ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm dark:border-emerald-900 dark:bg-emerald-950/30">
              <div className="flex items-center gap-2 font-semibold text-emerald-900 dark:text-emerald-200">
                <Gift className="h-4 w-4" />
                Gift Order
                {order.shippingAddress.giftWrap === 'true'
                  ? ' · Premium Gift Wrap Included'
                  : ''}
              </div>
              {order.shippingAddress.giftMessage ? (
                <p className="mt-1.5 italic text-emerald-800 dark:text-emerald-300">
                  &ldquo;{order.shippingAddress.giftMessage}&rdquo;
                </p>
              ) : null}
              {order.shippingAddress.hidePrices === 'true' ? (
                <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
                  Prices will be hidden on the packing slip.
                </p>
              ) : null}
            </div>
          ) : null}

          {order.shippingAddress ? (
            <div className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
              <h2 className="font-semibold">Shipping Address</h2>
              <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                {order.shippingAddress.fullName}
                <br />
                {order.shippingAddress.line1}
                {order.shippingAddress.line2
                  ? `, ${order.shippingAddress.line2}`
                  : ''}
                <br />
                {order.shippingAddress.city}
                {order.shippingAddress.state
                  ? `, ${order.shippingAddress.state}`
                  : ''}{' '}
                {order.shippingAddress.postalCode}
                <br />
                {order.shippingAddress.country}
              </p>
            </div>
          ) : null}

          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-600 dark:text-zinc-400">Subtotal</span>
              <span>{formatPrice(order.subtotalCents, order.currency)}</span>
            </div>
            {order.discountCents > 0 ? (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Discount</span>
                <span>-{formatPrice(order.discountCents, order.currency)}</span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="text-zinc-600 dark:text-zinc-400">Shipping</span>
              <span>
                {order.shippingCents === 0
                  ? 'Free'
                  : formatPrice(order.shippingCents, order.currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600 dark:text-zinc-400">Tax</span>
              <span>{formatPrice(order.taxCents, order.currency)}</span>
            </div>
            <Separator />
            <div className="flex justify-between text-base font-semibold">
              <span>Total</span>
              <span>{formatPrice(order.totalCents, order.currency)}</span>
            </div>
          </div>
        </CardContent>

        <CardFooter className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/products">Continue Shopping</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/account">View Account</Link>
          </Button>
        </CardFooter>
      </Card>

      {postOrderUpsells.length > 0 ? (
        <Card className="mt-8 border-amber-200/80 bg-amber-50/40 dark:border-amber-900/40 dark:bg-amber-950/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Thank-You Bonus Offer — Complete Your Setup
            </CardTitle>
            <CardDescription>
              Popular accessories shoppers pair with their order — add in one
              click.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {postOrderUpsells.slice(0, 2).map((item) => (
              <div
                key={item.variantId}
                className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950"
              >
                <Link
                  to="/products/$slug"
                  params={{ slug: item.slug }}
                  className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-900"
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
                    className="block truncate text-sm font-semibold hover:underline"
                  >
                    {item.title}
                  </Link>
                  <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    {formatPrice(item.priceCents, item.currency)}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={addToCart.isPending}
                  onClick={() =>
                    addToCart.mutate({
                      productId: item.productId,
                      variantId: item.variantId,
                      quantity: 1,
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </section>
  )
}
