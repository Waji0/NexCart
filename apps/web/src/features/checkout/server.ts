import crypto from 'node:crypto'
import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { z } from 'zod'
import { isAdminRole } from '@nexcart/core/roles'
import { and, asc, eq, sql } from '@nexcart/db'
import {
  cartItems,
  couponRedemptions,
  coupons,
  inventoryRecords,
  orderEvents,
  orderItems,
  orders,
  payments,
  shipments,
  shippingMethods,
} from '@nexcart/db/schema'
import { sendOrderConfirmationEmail } from '@nexcart/email'
import { getAuth } from '../../lib/auth'
import { getDb } from '../../lib/db'
import { getStripeClient } from '../../lib/stripe.server'
import {
  ESTIMATED_TAX_RATE,
  hydrateCartById,
  resolveCartId,
} from '../cart/cart-helpers.server'
import {
  createOrderAccessToken,
  verifyOrderAccessToken,
} from './order-token.server'
import type {
  CouponValidationResult,
  CreateCheckoutResult,
  OrderDetailView,
  ShippingMethodItem,
} from './types'

const validateCouponSchema = z.object({
  code: z.string().min(1),
  subtotalCents: z.number().int().min(0),
})

const GIFT_WRAP_FEE_CENTS = 499

const createCheckoutSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  shippingMethodId: z.string().uuid('Please select a shipping method'),
  couponCode: z.string().optional().nullable(),
  giftOptions: z
    .object({
      isGift: z.boolean().default(false),
      giftWrap: z.boolean().default(false),
      hidePrices: z.boolean().default(true),
      giftMessage: z.string().max(250).optional().default(''),
    })
    .optional(),
  shippingAddress: z.object({
    fullName: z.string().min(2, 'Full name is required'),
    line1: z.string().min(4, 'Street address is required'),
    line2: z.string().optional().default(''),
    city: z.string().min(2, 'City is required'),
    state: z.string().optional().default(''),
    postalCode: z.string().min(3, 'Postal code is required'),
    country: z.string().min(2).default('US'),
    phone: z.string().optional().default(''),
  }),
})

const orderNumberSchema = z.object({
  orderNumber: z.string().min(1),
  token: z.string().optional(),
})

function generateOrderNumber(): string {
  const random = crypto.randomBytes(3).toString('hex').toUpperCase()
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '')
  return `NXC-${datePart}-${random}`
}

async function evaluateCoupon(
  rawCode: string,
  subtotalCents: number,
): Promise<{
  couponId: string | null
  result: CouponValidationResult
}> {
  const db = getDb()
  const normalized = rawCode.trim().toUpperCase()

  const [coupon] = await db
    .select()
    .from(coupons)
    .where(and(eq(coupons.code, normalized), eq(coupons.isActive, true)))
    .limit(1)

  if (!coupon) {
    return {
      couponId: null,
      result: {
        valid: false,
        code: normalized,
        discountCents: 0,
        freeShipping: false,
        message: 'Coupon code not found or inactive.',
      },
    }
  }

  const now = new Date()
  if (coupon.startsAt && coupon.startsAt > now) {
    return {
      couponId: null,
      result: {
        valid: false,
        code: normalized,
        discountCents: 0,
        freeShipping: false,
        message: 'This coupon is not active yet.',
      },
    }
  }

  if (coupon.expiresAt && coupon.expiresAt < now) {
    return {
      couponId: null,
      result: {
        valid: false,
        code: normalized,
        discountCents: 0,
        freeShipping: false,
        message: 'This coupon has expired.',
      },
    }
  }

  if (
    coupon.maxRedemptions !== null &&
    coupon.redemptionCount >= coupon.maxRedemptions
  ) {
    return {
      couponId: null,
      result: {
        valid: false,
        code: normalized,
        discountCents: 0,
        freeShipping: false,
        message: 'This coupon has reached its redemption limit.',
      },
    }
  }

  if (coupon.minOrderCents !== null && subtotalCents < coupon.minOrderCents) {
    const minDollars = (coupon.minOrderCents / 100).toFixed(2)
    return {
      couponId: null,
      result: {
        valid: false,
        code: normalized,
        discountCents: 0,
        freeShipping: false,
        message: `Requires a minimum subtotal of $${minDollars}.`,
      },
    }
  }

  if (coupon.type === 'free_shipping') {
    return {
      couponId: coupon.id,
      result: {
        valid: true,
        code: normalized,
        type: 'free_shipping',
        discountCents: 0,
        freeShipping: true,
        message: 'Free shipping applied!',
      },
    }
  }

  const discountCents =
    coupon.type === 'percentage'
      ? Math.min(subtotalCents, Math.round((subtotalCents * coupon.value) / 100))
      : Math.min(subtotalCents, coupon.value)

  return {
    couponId: coupon.id,
    result: {
      valid: true,
      code: normalized,
      type: coupon.type,
      discountCents,
      freeShipping: false,
      message:
        coupon.type === 'percentage'
          ? `${coupon.value}% discount applied!`
          : `$${(discountCents / 100).toFixed(2)} discount applied!`,
    },
  }
}

export const getShippingMethodsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ShippingMethodItem[]> => {
    const db = getDb()
    const rows = await db
      .select()
      .from(shippingMethods)
      .where(eq(shippingMethods.isActive, true))
      .orderBy(asc(shippingMethods.priceCents))

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      code: row.code,
      description: row.description,
      priceCents: row.priceCents,
      freeThresholdCents: row.freeThresholdCents,
      estimatedDaysMin: row.estimatedDaysMin,
      estimatedDaysMax: row.estimatedDaysMax,
    }))
  },
)

export const validateCouponFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => validateCouponSchema.parse(raw))
  .handler(async ({ data }): Promise<CouponValidationResult> => {
    const { result } = await evaluateCoupon(data.code, data.subtotalCents)
    return result
  })

export const createCheckoutOrderFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => createCheckoutSchema.parse(raw))
  .handler(async ({ data }): Promise<CreateCheckoutResult> => {
    const db = getDb()
    const cartId = await resolveCartId(false)
    if (!cartId) {
      throw new Error('Your cart is empty.')
    }

    const cart = await hydrateCartById(cartId)
    if (cart.items.length === 0) {
      throw new Error('Your cart is empty.')
    }

    const [method] = await db
      .select()
      .from(shippingMethods)
      .where(
        and(
          eq(shippingMethods.id, data.shippingMethodId),
          eq(shippingMethods.isActive, true),
        ),
      )
      .limit(1)

    if (!method) {
      throw new Error('Selected shipping method is invalid.')
    }

    let userId: string | null = null
    try {
      const headers = getRequestHeaders()
      const session = await getAuth().api.getSession({ headers })
      userId = session?.user.id ?? null
    } catch {
      userId = null
    }

    let couponId: string | null = null
    let discountCents = 0
    let freeShippingFromCoupon = false

    if (data.couponCode && data.couponCode.trim().length > 0) {
      const evaluated = await evaluateCoupon(data.couponCode, cart.subtotalCents)
      if (!evaluated.result.valid) {
        throw new Error(evaluated.result.message)
      }
      couponId = evaluated.couponId
      discountCents = evaluated.result.discountCents
      freeShippingFromCoupon = evaluated.result.freeShipping
    }

    const shippingCents =
      freeShippingFromCoupon ||
      (method.freeThresholdCents !== null &&
        cart.subtotalCents >= method.freeThresholdCents)
        ? 0
        : method.priceCents

    const isGift = Boolean(data.giftOptions?.isGift)
    const giftWrap = isGift && Boolean(data.giftOptions?.giftWrap)
    const giftWrapCents = giftWrap ? GIFT_WRAP_FEE_CENTS : 0
    const giftMessage = isGift
      ? (data.giftOptions?.giftMessage ?? '').trim().slice(0, 250)
      : ''
    const hidePrices = isGift && Boolean(data.giftOptions?.hidePrices)

    const shippingAddressRecord: Record<string, string> = {
      ...data.shippingAddress,
      ...(isGift ? { isGift: 'true' } : {}),
      ...(giftWrap ? { giftWrap: 'true' } : {}),
      ...(hidePrices ? { hidePrices: 'true' } : {}),
      ...(giftMessage ? { giftMessage } : {}),
    }

    const effectiveSubtotalCents = cart.subtotalCents + giftWrapCents
    const taxableSubtotal = Math.max(0, effectiveSubtotalCents - discountCents)
    const taxCents = Math.round(taxableSubtotal * ESTIMATED_TAX_RATE)
    const totalCents = taxableSubtotal + shippingCents + taxCents

    const orderNumber = generateOrderNumber()
    const stripe = getStripeClient()
    const isStripeMode = stripe !== null

    const createdOrder = await db.transaction(async (tx) => {
      const sortedItems = [...cart.items].sort((a, b) =>
        a.variantId.localeCompare(b.variantId),
      )

      for (const item of sortedItems) {
        const [inv] = await tx
          .select()
          .from(inventoryRecords)
          .where(eq(inventoryRecords.variantId, item.variantId))
          .for('update')
          .limit(1)

        const available = inv?.quantityAvailable ?? 0
        const allowBackorder = inv?.allowBackorder ?? false

        if (!allowBackorder && item.quantity > available) {
          throw new Error(
            `Insufficient stock for ${item.productTitle} (${item.variantTitle}). Only ${available} remaining.`,
          )
        }

        if (inv && !allowBackorder) {
          await tx
            .update(inventoryRecords)
            .set({
              quantityAvailable: Math.max(0, available - item.quantity),
              quantityReserved: isStripeMode
                ? inv.quantityReserved + item.quantity
                : inv.quantityReserved,
              updatedAt: new Date(),
            })
            .where(eq(inventoryRecords.id, inv.id))
        }
      }

      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId,
          guestEmail: data.email,
          status: isStripeMode ? 'pending' : 'paid',
          currency: cart.currency,
          subtotalCents: effectiveSubtotalCents,
          discountCents,
          shippingCents,
          taxCents,
          totalCents,
          shippingMethodId: method.id,
          shippingAddress: shippingAddressRecord,
          billingAddress: data.shippingAddress,
        })
        .returning()

      if (!order) {
        throw new Error('Failed to create order.')
      }

      await tx.insert(orderItems).values([
        ...cart.items.map((item) => ({
          orderId: order.id,
          productId: item.productId,
          variantId: item.variantId,
          productTitle: item.productTitle,
          variantTitle: item.variantTitle,
          sku: item.sku,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
          totalPriceCents: item.lineTotalCents,
        })),
        ...(giftWrap
          ? [
              {
                orderId: order.id,
                productId: null,
                variantId: null,
                productTitle: 'Premium Gift Wrap',
                variantTitle: hidePrices
                  ? 'Gift receipt (prices hidden)'
                  : 'Gift wrap',
                sku: 'GIFT-WRAP',
                quantity: 1,
                unitPriceCents: GIFT_WRAP_FEE_CENTS,
                totalPriceCents: GIFT_WRAP_FEE_CENTS,
              },
            ]
          : []),
      ])

      await tx.insert(orderEvents).values({
        orderId: order.id,
        status: isStripeMode ? 'pending' : 'paid',
        note: isStripeMode
          ? 'Order created; awaiting Stripe payment.'
          : 'Order paid via local test checkout.',
        actorId: userId,
      })

      if (couponId) {
        await tx.insert(couponRedemptions).values({
          couponId,
          orderId: order.id,
          userId,
          discountCents,
        })
        await tx
          .update(coupons)
          .set({ redemptionCount: sql`${coupons.redemptionCount} + 1` })
          .where(eq(coupons.id, couponId))
      }

      await tx.insert(payments).values({
        orderId: order.id,
        provider: isStripeMode ? 'stripe' : 'test',
        amountCents: totalCents,
        currency: cart.currency,
        status: isStripeMode ? 'pending' : 'succeeded',
        metadata: { cartId },
      })

      if (!isStripeMode) {
        await tx.delete(cartItems).where(eq(cartItems.cartId, cartId))
      }

      return order
    })

    const accessToken = createOrderAccessToken(
      createdOrder.orderNumber,
      createdOrder.id,
    )

    if (!isStripeMode) {
      await sendOrderConfirmationEmail({
        to: data.email,
        customerName: data.shippingAddress.fullName,
        orderNumber: createdOrder.orderNumber,
        currency: createdOrder.currency,
        subtotalCents: cart.subtotalCents,
        discountCents,
        shippingCents,
        taxCents,
        totalCents,
        items: cart.items.map((item) => ({
          productTitle: item.productTitle,
          variantTitle: item.variantTitle,
          quantity: item.quantity,
          totalPriceCents: item.lineTotalCents,
        })),
      })

      return {
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        accessToken,
        checkoutUrl: null,
        mode: 'test',
      }
    }

    const appUrl = process.env.APP_URL ?? 'http://localhost:3000'
    let stripeCouponId: string | undefined
    if (discountCents > 0) {
      const normalizedCoupon = data.couponCode?.trim().toUpperCase()
      const stripeCoupon = await stripe.coupons.create({
        amount_off: discountCents,
        currency: cart.currency.toLowerCase(),
        duration: 'once',
        name: normalizedCoupon ? `Coupon ${normalizedCoupon}` : 'Order Discount',
      })
      stripeCouponId = stripeCoupon.id
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: data.email,
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      success_url: `${appUrl}/orders/${createdOrder.orderNumber}?token=${encodeURIComponent(accessToken)}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/checkout?cancelled=1`,
      ...(stripeCouponId ? { discounts: [{ coupon: stripeCouponId }] } : {}),
      metadata: {
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        cartId,
      },
      line_items: [
        ...cart.items.map((item) => ({
          quantity: item.quantity,
          price_data: {
            currency: cart.currency.toLowerCase(),
            unit_amount: item.unitPriceCents,
            product_data: {
              name: `${item.productTitle} (${item.variantTitle})`,
            },
          },
        })),
        ...(giftWrap
          ? [
              {
                quantity: 1,
                price_data: {
                  currency: cart.currency.toLowerCase(),
                  unit_amount: GIFT_WRAP_FEE_CENTS,
                  product_data: { name: 'Premium Gift Wrap' },
                },
              },
            ]
          : []),
        ...(shippingCents > 0
          ? [
              {
                quantity: 1,
                price_data: {
                  currency: cart.currency.toLowerCase(),
                  unit_amount: shippingCents,
                  product_data: { name: method.name },
                },
              },
            ]
          : []),
        ...(taxCents > 0
          ? [
              {
                quantity: 1,
                price_data: {
                  currency: cart.currency.toLowerCase(),
                  unit_amount: taxCents,
                  product_data: { name: 'Estimated Tax' },
                },
              },
            ]
          : []),
      ],
    })

    if (session.payment_intent && typeof session.payment_intent === 'string') {
      await db
        .update(payments)
        .set({ providerPaymentIntentId: session.payment_intent })
        .where(eq(payments.orderId, createdOrder.id))
    }

    return {
      orderId: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      accessToken,
      checkoutUrl: session.url,
      mode: 'stripe',
    }
  })

export const getOrderByNumberFn = createServerFn({ method: 'GET' })
  .validator((raw: unknown) => orderNumberSchema.parse(raw))
  .handler(async ({ data }): Promise<OrderDetailView | null> => {
    const db = getDb()
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, data.orderNumber))
      .limit(1)

    if (!order) return null

    let isAuthorized = false
    try {
      const headers = getRequestHeaders()
      const session = await getAuth().api.getSession({ headers })
      if (session?.user) {
        const role = (session.user as { role?: string }).role
        if (order.userId === session.user.id || isAdminRole(role)) {
          isAuthorized = true
        }
      }
    } catch {
      // Unauthenticated request — fall through to signed token verification
    }

    if (
      !isAuthorized &&
      data.token &&
      verifyOrderAccessToken(order.orderNumber, order.id, data.token)
    ) {
      isAuthorized = true
    }

    if (!isAuthorized) {
      return null
    }

    const [items, paymentRows, eventRows, shipmentRows] = await Promise.all([
      db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
      db
        .select()
        .from(payments)
        .where(eq(payments.orderId, order.id))
        .limit(1),
      db
        .select()
        .from(orderEvents)
        .where(eq(orderEvents.orderId, order.id))
        .orderBy(asc(orderEvents.createdAt)),
      db
        .select()
        .from(shipments)
        .where(eq(shipments.orderId, order.id))
        .limit(1),
    ])

    const shipment = shipmentRows[0] ?? null

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      currency: order.currency,
      guestEmail: order.guestEmail,
      subtotalCents: order.subtotalCents,
      discountCents: order.discountCents,
      shippingCents: order.shippingCents,
      taxCents: order.taxCents,
      totalCents: order.totalCents,
      shippingAddress: order.shippingAddress ?? null,
      createdAt: order.createdAt.toISOString(),
      paymentStatus: paymentRows[0]?.status ?? null,
      events: eventRows.map((ev) => ({
        id: ev.id,
        status: ev.status,
        note: ev.note,
        createdAt: ev.createdAt.toISOString(),
      })),
      shipment: shipment
        ? {
            carrier: shipment.carrier,
            trackingNumber: shipment.trackingNumber,
            trackingUrl: shipment.trackingUrl,
            shippedAt: shipment.shippedAt
              ? shipment.shippedAt.toISOString()
              : null,
            deliveredAt: shipment.deliveredAt
              ? shipment.deliveredAt.toISOString()
              : null,
          }
        : null,
      items: items.map((item) => ({
        id: item.id,
        productTitle: item.productTitle,
        variantTitle: item.variantTitle,
        sku: item.sku,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        totalPriceCents: item.totalPriceCents,
      })),
    }
  })
