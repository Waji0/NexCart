import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Mail, ShoppingCart } from 'lucide-react'
import { formatPrice } from '@nexcart/core/currency'
import { Badge, Button, Card, Input } from '@nexcart/ui'
import {
  getAdminAbandonedCartsFn,
  sendCartRecoveryEmailFn,
} from '../../features/admin/server'
import { addToast } from '../../stores/ui-store'

export const Route = createFileRoute('/admin/abandoned-carts')({
  head: () => ({
    meta: [{ title: 'Abandoned Carts | Admin | NexCart' }],
  }),
  component: AdminAbandonedCartsPage,
})

function AdminAbandonedCartsPage() {
  const { data: carts = [], isLoading } = useQuery({
    queryKey: ['admin', 'abandoned-carts'],
    queryFn: () => getAdminAbandonedCartsFn(),
  })
  const [couponCode, setCouponCode] = useState('WELCOME10')

  const sendMutation = useMutation({
    mutationFn: (cartId: string) =>
      sendCartRecoveryEmailFn({ data: { cartId, couponCode } }),
    onSuccess: (res) => {
      addToast({
        title: 'Recovery email sent',
        description:
          res.mode === 'resend'
            ? 'Dispatched via Resend.'
            : 'Logged in dev console (set RESEND_API_KEY to deliver live).',
        variant: 'success',
      })
    },
    onError: (err) => {
      addToast({
        title: 'Could not send email',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Abandoned Cart Recovery
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Re-engage shoppers who left items in their cart with a 1-click
            recovery email.
          </p>
        </div>

        <div className="w-full max-w-xs space-y-1">
          <label
            htmlFor="recovery-coupon"
            className="text-xs font-medium text-zinc-500"
          >
            Incentive coupon code (optional)
          </label>
          <Input
            id="recovery-coupon"
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value)}
            placeholder="WELCOME10"
          />
        </div>
      </div>

      {isLoading ? (
        <Card className="h-40 animate-pulse bg-zinc-100 dark:bg-zinc-900" />
      ) : carts.length === 0 ? (
        <Card className="p-10 text-center">
          <ShoppingCart className="mx-auto h-8 w-8 text-zinc-400" />
          <p className="mt-3 text-sm font-medium">No abandoned carts right now</p>
          <p className="mt-1 text-xs text-zinc-500">
            Active carts with unpurchased items will appear here automatically.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {carts.map((cart) => (
            <Card key={cart.cartId} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">
                      {cart.customerEmail ?? 'Anonymous shopper'}
                    </p>
                    <Badge variant="secondary">
                      {cart.itemCount}{' '}
                      {cart.itemCount === 1 ? 'item' : 'items'}
                    </Badge>
                    <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatPrice(cart.subtotalCents, cart.currency)}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500">
                    Last updated {new Date(cart.updatedAt).toLocaleString()}
                  </p>
                  <ul className="pt-1 text-xs text-zinc-600 dark:text-zinc-300">
                    {cart.items.map((item, idx) => (
                      <li key={idx}>
                        • {item.productTitle} × {item.quantity} (
                        {formatPrice(
                          item.unitPriceCents * item.quantity,
                          cart.currency,
                        )}
                        )
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  type="button"
                  size="sm"
                  disabled={!cart.customerEmail || sendMutation.isPending}
                  onClick={() => sendMutation.mutate(cart.cartId)}
                >
                  <Mail className="h-3.5 w-3.5" />
                  {cart.customerEmail ? 'Send Recovery Email' : 'No Email'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
