import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { CheckCircle2, Package } from 'lucide-react'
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
  Separator,
} from '@nexcart/ui'
import { getOrderByNumberFn } from '../../features/checkout/server'

export const Route = createFileRoute('/orders/$orderNumber')({
  loader: async ({ params }) => {
    const order = await getOrderByNumberFn({
      data: { orderNumber: params.orderNumber },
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
    </section>
  )
}
