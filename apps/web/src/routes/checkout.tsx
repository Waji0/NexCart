import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { useDebouncedCallback } from '@tanstack/react-pacer'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Check, Gift, Lock, ShieldCheck, Tag } from 'lucide-react'
import { z } from 'zod'
import { formatPrice } from '@nexcart/core/currency'
import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Separator,
} from '@nexcart/ui'
import { addressesQueryOptions } from '../features/account/queries'
import { CART_QUERY_KEY, cartQueryOptions } from '../features/cart/queries'
import {
  createCheckoutOrderFn,
  getShippingMethodsFn,
  validateCouponFn,
} from '../features/checkout/server'
import type { CouponValidationResult } from '../features/checkout/types'
import { useSession } from '../lib/auth-client'
import { setAppliedCouponCode } from '../stores/cart-store'
import { addToast } from '../stores/ui-store'

const checkoutSearchSchema = z.object({
  cancelled: z.union([z.string(), z.number()]).optional(),
})

export const Route = createFileRoute('/checkout')({
  validateSearch: checkoutSearchSchema,
  loader: async ({ context }) => {
    const [cart, shippingMethods] = await Promise.all([
      context.queryClient.ensureQueryData(cartQueryOptions()),
      getShippingMethodsFn(),
    ])
    return { cart, shippingMethods }
  },
  head: () => ({
    meta: [{ title: 'Checkout | NexCart' }],
  }),
  component: CheckoutPage,
})

function CheckoutPage() {
  const { shippingMethods } = Route.useLoaderData()
  const { cancelled } = Route.useSearch()
  const { data: sessionData } = useSession()
  const { data: cart } = useQuery(cartQueryOptions())
  const { data: savedAddresses = [] } = useQuery({
    ...addressesQueryOptions(),
    enabled: Boolean(sessionData?.user),
  })
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const [selectedShippingId, setSelectedShippingId] = useState<string>(
    shippingMethods[0]?.id ?? '',
  )
  const [couponInput, setCouponInput] = useState('')
  const [couponResult, setCouponResult] =
    useState<CouponValidationResult | null>(null)
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isGift, setIsGift] = useState(false)
  const [giftWrap, setGiftWrap] = useState(false)
  const [hidePrices, setHidePrices] = useState(true)
  const [giftMessage, setGiftMessage] = useState('')

  const items = cart?.items ?? []
  const subtotalCents = cart?.subtotalCents ?? 0
  const giftWrapCents = isGift && giftWrap ? 499 : 0
  const selectedMethod =
    shippingMethods.find((m) => m.id === selectedShippingId) ??
    shippingMethods[0] ??
    null

  const discountCents = couponResult?.valid ? couponResult.discountCents : 0
  const shippingCents =
    !selectedMethod ||
    (couponResult?.valid && couponResult.freeShipping) ||
    (selectedMethod.freeThresholdCents !== null &&
      subtotalCents >= selectedMethod.freeThresholdCents)
      ? 0
      : selectedMethod.priceCents

  const taxableSubtotal = Math.max(
    0,
    subtotalCents + giftWrapCents - discountCents,
  )
  const taxCents = Math.round(taxableSubtotal * 0.08)
  const totalCents = taxableSubtotal + shippingCents + taxCents

  const debouncedValidateCoupon = useDebouncedCallback(
    async (code: string) => {
      const trimmed = code.trim()
      if (!trimmed) {
        setCouponResult(null)
        setAppliedCouponCode(null)
        setIsValidatingCoupon(false)
        return
      }
      try {
        const res = await validateCouponFn({
          data: { code: trimmed, subtotalCents },
        })
        setCouponResult(res)
        setAppliedCouponCode(res.valid ? res.code : null)
      } catch {
        setCouponResult({
          valid: false,
          code: trimmed.toUpperCase(),
          discountCents: 0,
          freeShipping: false,
          message: 'Unable to validate coupon right now.',
        })
      } finally {
        setIsValidatingCoupon(false)
      }
    },
    { wait: 450 },
  )

  const form = useForm({
    defaultValues: {
      email: sessionData?.user.email ?? '',
      fullName: sessionData?.user.name ?? '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      postalCode: '',
      country: 'US',
      phone: '',
    },
    onSubmit: async ({ value }) => {
      setSubmitError(null)
      if (!selectedMethod) {
        setSubmitError('Please select a shipping method.')
        return
      }

      try {
        const result = await createCheckoutOrderFn({
          data: {
            email: value.email,
            shippingMethodId: selectedMethod.id,
            couponCode: couponResult?.valid ? couponResult.code : null,
            giftOptions: {
              isGift,
              giftWrap: isGift && giftWrap,
              hidePrices: isGift && hidePrices,
              giftMessage: isGift ? giftMessage : '',
            },
            shippingAddress: {
              fullName: value.fullName,
              line1: value.line1,
              line2: value.line2,
              city: value.city,
              state: value.state,
              postalCode: value.postalCode,
              country: value.country,
              phone: value.phone,
            },
          },
        })

        if (result.checkoutUrl) {
          window.location.href = result.checkoutUrl
          return
        }

        await queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY })
        setAppliedCouponCode(null)
        addToast({
          title: 'Order confirmed!',
          description: `Order ${result.orderNumber} has been placed.`,
          variant: 'success',
        })
        await navigate({
          to: '/orders/$orderNumber',
          params: { orderNumber: result.orderNumber },
          search: { token: result.accessToken },
        })
      } catch (error) {
        setSubmitError(
          error instanceof Error
            ? error.message
            : 'Checkout failed. Please check your details and try again.',
        )
      }
    },
  })

  if (items.length === 0) {
    return (
      <section className="mx-auto w-full max-w-2xl px-4 py-16 text-center">
        <Card className="p-10">
          <h1 className="text-2xl font-semibold">Your cart is empty</h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Add at least one product before proceeding to checkout.
          </p>
          <Button asChild className="mt-6">
            <Link to="/products">Browse Products</Link>
          </Button>
        </Card>
      </section>
    )
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Checkout</h1>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        {sessionData?.user
          ? `Checking out as ${sessionData.user.email}`
          : 'Checking out as a guest — or sign in to save your order history.'}
      </p>

      {cancelled ? (
        <Alert variant="destructive" className="mt-6">
          <AlertDescription>
            Payment was cancelled. Your cart items are still saved so you can
            try again.
          </AlertDescription>
        </Alert>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          e.stopPropagation()
          void form.handleSubmit()
        }}
        className="mt-8 grid gap-8 lg:grid-cols-3"
      >
        <div className="space-y-6 lg:col-span-2">
          {submitError ? (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Contact &amp; Shipping Address</CardTitle>
              <CardDescription>
                We will send your order confirmation and tracking updates here.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {savedAddresses.length > 0 ? (
                <div className="space-y-2 sm:col-span-2">
                  <Label>Fill from saved address</Label>
                  <div className="flex flex-wrap gap-2">
                    {savedAddresses.map((addr) => (
                      <Button
                        key={addr.id}
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          form.setFieldValue('fullName', addr.fullName)
                          form.setFieldValue('line1', addr.line1)
                          form.setFieldValue('line2', addr.line2 ?? '')
                          form.setFieldValue('city', addr.city)
                          form.setFieldValue('state', addr.state ?? '')
                          form.setFieldValue('postalCode', addr.postalCode)
                          form.setFieldValue('country', addr.country)
                          addToast({
                            title: 'Address applied',
                            description: `Filled from "${addr.label ?? addr.fullName}".`,
                          })
                        }}
                      >
                        {addr.label ?? addr.fullName} ({addr.city})
                      </Button>
                    ))}
                  </div>
                </div>
              ) : null}
              <form.Field name="email">
                {(field) => (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="checkout-email">Email address</Label>
                    <Input
                      id="checkout-email"
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="fullName">
                {(field) => (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="checkout-name">Full name</Label>
                    <Input
                      id="checkout-name"
                      required
                      placeholder="Alex Morgan"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="line1">
                {(field) => (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="checkout-line1">Street address</Label>
                    <Input
                      id="checkout-line1"
                      required
                      placeholder="123 Market St"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="line2">
                {(field) => (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="checkout-line2">
                      Apartment, suite, etc. (optional)
                    </Label>
                    <Input
                      id="checkout-line2"
                      placeholder="Apt 4B"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="city">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="checkout-city">City</Label>
                    <Input
                      id="checkout-city"
                      required
                      placeholder="San Francisco"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="state">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="checkout-state">State / Province</Label>
                    <Input
                      id="checkout-state"
                      placeholder="CA"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="postalCode">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="checkout-postal">Postal code</Label>
                    <Input
                      id="checkout-postal"
                      required
                      placeholder="94103"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="country">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="checkout-country">Country</Label>
                    <Input
                      id="checkout-country"
                      required
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Shipping Method</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {shippingMethods.map((method) => {
                const isSelected = selectedMethod?.id === method.id
                const isFree =
                  (couponResult?.valid && couponResult.freeShipping) ||
                  (method.freeThresholdCents !== null &&
                    subtotalCents >= method.freeThresholdCents)

                return (
                  <label
                    key={method.id}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 transition-colors ${
                      isSelected
                        ? 'border-zinc-900 bg-zinc-50 dark:border-zinc-100 dark:bg-zinc-900'
                        : 'border-zinc-200 hover:border-zinc-400 dark:border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="shippingMethod"
                        checked={isSelected}
                        onChange={() => setSelectedShippingId(method.id)}
                        className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
                      />
                      <div>
                        <p className="text-sm font-medium">{method.name}</p>
                        {method.description ? (
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {method.description}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <span className="text-sm font-semibold">
                      {isFree ? 'Free' : formatPrice(method.priceCents)}
                    </span>
                  </label>
                )
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Gift className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Gift Options
              </CardTitle>
              <CardDescription>
                Sending this order as a gift? Add a personalized note or premium
                wrapping.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={isGift}
                  onChange={(e) => setIsGift(e.target.checked)}
                  className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
                />
                This order is a gift
              </label>

              {isGift ? (
                <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
                  <label className="flex cursor-pointer items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={giftWrap}
                        onChange={(e) => setGiftWrap(e.target.checked)}
                        className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
                      />
                      Add premium gift wrap &amp; ribbon
                    </span>
                    <span className="font-semibold">+$4.99</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={hidePrices}
                      onChange={(e) => setHidePrices(e.target.checked)}
                      className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
                    />
                    Hide prices on packing slip
                  </label>

                  <div className="space-y-1.5">
                    <Label htmlFor="checkout-gift-note">
                      Gift message (optional)
                    </Label>
                    <textarea
                      id="checkout-gift-note"
                      rows={2}
                      maxLength={250}
                      value={giftMessage}
                      onChange={(e) => setGiftMessage(e.target.value)}
                      placeholder="Write a personal note to include in the box..."
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-100"
                    />
                    <p className="text-right text-[11px] text-zinc-400">
                      {giftMessage.length}/250
                    </p>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3 py-2.5"
                  >
                    <div>
                      <p className="font-medium">{item.productTitle}</p>
                      <p className="text-xs text-zinc-500">
                        {item.variantTitle} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-medium">
                      {formatPrice(item.lineTotalCents)}
                    </span>
                  </li>
                ))}
              </ul>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="checkout-coupon" className="flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5" />
                  Coupon code
                </Label>
                <Input
                  id="checkout-coupon"
                  placeholder="Try WELCOME10, SAVE20, or FREESHIP"
                  value={couponInput}
                  onChange={(e) => {
                    const next = e.target.value
                    setCouponInput(next)
                    setIsValidatingCoupon(next.trim().length > 0)
                    debouncedValidateCoupon(next)
                  }}
                />
                {isValidatingCoupon ? (
                  <p className="text-xs text-zinc-500">Validating coupon...</p>
                ) : couponResult ? (
                  <p
                    className={`flex items-center gap-1 text-xs ${
                      couponResult.valid
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {couponResult.valid ? <Check className="h-3.5 w-3.5" /> : null}
                    {couponResult.message}
                  </p>
                ) : null}
              </div>

              <Separator />

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-zinc-600 dark:text-zinc-400">
                    Subtotal
                  </span>
                  <span>{formatPrice(subtotalCents)}</span>
                </div>
                {giftWrapCents > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-zinc-600 dark:text-zinc-400">
                      Premium Gift Wrap
                    </span>
                    <span>{formatPrice(giftWrapCents)}</span>
                  </div>
                ) : null}
                {discountCents > 0 ? (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Discount ({couponResult?.code})</span>
                    <span>-{formatPrice(discountCents)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span className="text-zinc-600 dark:text-zinc-400">
                    Shipping
                  </span>
                  <span>
                    {shippingCents === 0 ? 'Free' : formatPrice(shippingCents)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-600 dark:text-zinc-400">
                    Estimated Tax (8%)
                  </span>
                  <span>{formatPrice(taxCents)}</span>
                </div>
                <Separator />
                <div className="flex justify-between text-base font-semibold">
                  <span>Total</span>
                  <span>{formatPrice(totalCents)}</span>
                </div>
              </div>

              <form.Subscribe
                selector={(state) => [state.canSubmit, state.isSubmitting]}
              >
                {([canSubmit, isSubmitting]) => (
                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={!canSubmit || isSubmitting}
                  >
                    <Lock className="h-4 w-4" />
                    {isSubmitting
                      ? 'Processing order...'
                      : `Place Order (${formatPrice(totalCents)})`}
                  </Button>
                )}
              </form.Subscribe>

              <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Apple Pay · Google Pay · Link · Cards via Stripe</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>
    </section>
  )
}
