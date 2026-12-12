import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { formatPrice } from '@nexcart/core/currency'
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from '@nexcart/ui'
import { adminCouponsQueryOptions } from '../../features/admin/queries'
import {
  createAdminCouponFn,
  toggleAdminCouponFn,
} from '../../features/admin/server'
import { addToast } from '../../stores/ui-store'

export const Route = createFileRoute('/admin/coupons')({
  head: () => ({
    meta: [{ title: 'Coupons | Admin | NexCart' }],
  }),
  component: AdminCouponsPage,
})

function AdminCouponsPage() {
  const { data: coupons = [] } = useQuery(adminCouponsQueryOptions())
  const queryClient = useQueryClient()
  const [showCreate, setShowCreate] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const toggleMutation = useMutation({
    mutationFn: (input: { couponId: string; isActive: boolean }) =>
      toggleAdminCouponFn({ data: input }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] })
      addToast({ title: 'Coupon status updated' })
    },
  })

  const form = useForm({
    defaultValues: {
      code: '',
      type: 'percentage' as 'percentage' | 'fixed_amount' | 'free_shipping',
      value: '15',
      minOrderDollars: '',
    },
    onSubmit: async ({ value }) => {
      setFormError(null)
      try {
        const numericValue =
          value.type === 'free_shipping'
            ? 0
            : value.type === 'fixed_amount'
              ? Math.round(Number(value.value) * 100)
              : Math.round(Number(value.value))

        const minOrderCents = value.minOrderDollars
          ? Math.round(Number(value.minOrderDollars) * 100)
          : null

        await createAdminCouponFn({
          data: {
            code: value.code,
            type: value.type,
            value: numericValue,
            minOrderCents,
          },
        })
        await queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] })
        form.reset()
        setShowCreate(false)
        addToast({ title: 'Coupon created', variant: 'success' })
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'Unable to create coupon.',
        )
      }
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Coupons &amp; Promotions
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Create discount codes and toggle active promotions.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => setShowCreate((prev) => !prev)}
        >
          <Plus className="h-4 w-4" />
          {showCreate ? 'Cancel' : 'New Coupon'}
        </Button>
      </div>

      {showCreate ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create Coupon</CardTitle>
          </CardHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              e.stopPropagation()
              void form.handleSubmit()
            }}
          >
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {formError ? (
                <Alert variant="destructive" className="sm:col-span-2">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              ) : null}

              <form.Field name="code">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="coupon-code">Code</Label>
                    <Input
                      id="coupon-code"
                      required
                      placeholder="SUMMER15"
                      value={field.state.value}
                      onChange={(e) =>
                        field.handleChange(e.target.value.toUpperCase())
                      }
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="type">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="coupon-type">Discount Type</Label>
                    <select
                      id="coupon-type"
                      value={field.state.value}
                      onChange={(e) =>
                        field.handleChange(
                          e.target.value as
                            | 'percentage'
                            | 'fixed_amount'
                            | 'free_shipping',
                        )
                      }
                      className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-800 dark:bg-zinc-950"
                    >
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed_amount">Fixed Amount ($)</option>
                      <option value="free_shipping">Free Shipping</option>
                    </select>
                  </div>
                )}
              </form.Field>

              <form.Field name="value">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="coupon-value">
                      Value (% or USD, ignored for free shipping)
                    </Label>
                    <Input
                      id="coupon-value"
                      type="number"
                      min="0"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="minOrderDollars">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="coupon-min">Min Order (USD, optional)</Label>
                    <Input
                      id="coupon-min"
                      type="number"
                      min="0"
                      placeholder="50"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>
            </CardContent>
            <CardFooter>
              <form.Subscribe
                selector={(state) => [state.canSubmit, state.isSubmitting]}
              >
                {([canSubmit, isSubmitting]) => (
                  <Button type="submit" disabled={!canSubmit || isSubmitting}>
                    {isSubmitting ? 'Creating...' : 'Create Coupon'}
                  </Button>
                )}
              </form.Subscribe>
            </CardFooter>
          </form>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Discount</th>
                <th className="px-4 py-3 font-medium">Min Order</th>
                <th className="px-4 py-3 font-medium">Redemptions</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {coupons.map((coupon) => (
                <tr key={coupon.id}>
                  <td className="px-4 py-3 font-mono font-semibold">
                    {coupon.code}
                  </td>
                  <td className="px-4 py-3">
                    {coupon.type === 'percentage'
                      ? `${coupon.value}% off`
                      : coupon.type === 'fixed_amount'
                        ? `${formatPrice(coupon.value)} off`
                        : 'Free Shipping'}
                  </td>
                  <td className="px-4 py-3">
                    {coupon.minOrderCents
                      ? formatPrice(coupon.minOrderCents)
                      : '—'}
                  </td>
                  <td className="px-4 py-3">{coupon.redemptionCount}</td>
                  <td className="px-4 py-3">
                    <Badge variant={coupon.isActive ? 'success' : 'secondary'}>
                      {coupon.isActive ? 'Active' : 'Disabled'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={toggleMutation.isPending}
                      onClick={() =>
                        toggleMutation.mutate({
                          couponId: coupon.id,
                          isActive: !coupon.isActive,
                        })
                      }
                    >
                      {coupon.isActive ? 'Disable' : 'Enable'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
