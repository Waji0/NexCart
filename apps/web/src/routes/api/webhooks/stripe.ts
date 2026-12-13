import { createFileRoute } from '@tanstack/react-router'
import type Stripe from 'stripe'
import { eq, sql } from '@nexcart/db'
import {
  cartItems,
  couponRedemptions,
  coupons,
  inventoryRecords,
  orderEvents,
  orderItems,
  orders,
  payments,
  refunds,
} from '@nexcart/db/schema'
import { sendOrderConfirmationEmail } from '@nexcart/email'
import { getDb } from '../../../lib/db'
import { getStripeClient } from '../../../lib/stripe.server'

export const Route = createFileRoute('/api/webhooks/stripe')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const stripe = getStripeClient()
        const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

        if (!stripe || !webhookSecret) {
          return new Response('Stripe webhook not configured', { status: 503 })
        }

        const signature = request.headers.get('stripe-signature')
        if (!signature) {
          return new Response('Missing stripe-signature header', {
            status: 400,
          })
        }

        const rawBody = await request.text()

        let event: Stripe.Event
        try {
          event = stripe.webhooks.constructEvent(
            rawBody,
            signature,
            webhookSecret,
          )
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Invalid signature'
          return new Response(`Webhook signature error: ${message}`, {
            status: 400,
          })
        }

        const db = getDb()

        if (event.type === 'checkout.session.completed') {
          const session = event.data.object
          const orderId = session.metadata?.orderId
          const cartId = session.metadata?.cartId

          if (orderId) {
            const [existingPayment] = await db
              .select()
              .from(payments)
              .where(eq(payments.orderId, orderId))
              .limit(1)

            if (existingPayment && existingPayment.status === 'succeeded') {
              return new Response(JSON.stringify({ received: true, duplicate: true }), {
                status: 200,
                headers: { 'content-type': 'application/json' },
              })
            }

            await db.transaction(async (tx) => {
              await tx
                .update(orders)
                .set({ status: 'paid', updatedAt: new Date() })
                .where(eq(orders.id, orderId))

              await tx
                .update(payments)
                .set({
                  status: 'succeeded',
                  providerPaymentIntentId:
                    typeof session.payment_intent === 'string'
                      ? session.payment_intent
                      : existingPayment?.providerPaymentIntentId ?? null,
                  updatedAt: new Date(),
                })
                .where(eq(payments.orderId, orderId))

              const items = await tx
                .select()
                .from(orderItems)
                .where(eq(orderItems.orderId, orderId))

              const sortedItems = items
                .filter((i): i is typeof i & { variantId: string } =>
                  Boolean(i.variantId),
                )
                .sort((a, b) => a.variantId.localeCompare(b.variantId))

              for (const item of sortedItems) {
                const [inv] = await tx
                  .select()
                  .from(inventoryRecords)
                  .where(eq(inventoryRecords.variantId, item.variantId))
                  .for('update')
                  .limit(1)

                if (inv && !inv.allowBackorder) {
                  await tx
                    .update(inventoryRecords)
                    .set({
                      quantityReserved: Math.max(
                        0,
                        inv.quantityReserved - item.quantity,
                      ),
                      updatedAt: new Date(),
                    })
                    .where(eq(inventoryRecords.id, inv.id))
                }
              }

              await tx.insert(orderEvents).values({
                orderId,
                status: 'paid',
                note: `Stripe Checkout session ${session.id} completed.`,
              })

              if (cartId) {
                await tx.delete(cartItems).where(eq(cartItems.cartId, cartId))
              }
            })

            const [order] = await db
              .select()
              .from(orders)
              .where(eq(orders.id, orderId))
              .limit(1)

            if (order?.guestEmail) {
              const items = await db
                .select()
                .from(orderItems)
                .where(eq(orderItems.orderId, order.id))

              await sendOrderConfirmationEmail({
                to: order.guestEmail,
                customerName:
                  order.shippingAddress?.fullName ?? 'Valued Customer',
                orderNumber: order.orderNumber,
                currency: order.currency,
                subtotalCents: order.subtotalCents,
                discountCents: order.discountCents,
                shippingCents: order.shippingCents,
                taxCents: order.taxCents,
                totalCents: order.totalCents,
                items: items.map((i) => ({
                  productTitle: i.productTitle,
                  variantTitle: i.variantTitle,
                  quantity: i.quantity,
                  totalPriceCents: i.totalPriceCents,
                })),
              })
            }
          }
        } else if (event.type === 'checkout.session.expired') {
          const session = event.data.object
          const orderId = session.metadata?.orderId

          if (orderId) {
            await db.transaction(async (tx) => {
              const [order] = await tx
                .select()
                .from(orders)
                .where(eq(orders.id, orderId))
                .for('update')
                .limit(1)

              if (!order || order.status !== 'pending') {
                return
              }

              const items = await tx
                .select()
                .from(orderItems)
                .where(eq(orderItems.orderId, orderId))

              const sortedItems = items
                .filter((i): i is typeof i & { variantId: string } =>
                  Boolean(i.variantId),
                )
                .sort((a, b) => a.variantId.localeCompare(b.variantId))

              for (const item of sortedItems) {
                const [inv] = await tx
                  .select()
                  .from(inventoryRecords)
                  .where(eq(inventoryRecords.variantId, item.variantId))
                  .for('update')
                  .limit(1)

                if (inv && !inv.allowBackorder) {
                  await tx
                    .update(inventoryRecords)
                    .set({
                      quantityAvailable: inv.quantityAvailable + item.quantity,
                      quantityReserved: Math.max(
                        0,
                        inv.quantityReserved - item.quantity,
                      ),
                      updatedAt: new Date(),
                    })
                    .where(eq(inventoryRecords.id, inv.id))
                }
              }

              const redemptions = await tx
                .select()
                .from(couponRedemptions)
                .where(eq(couponRedemptions.orderId, orderId))

              for (const redemption of redemptions) {
                await tx
                  .update(coupons)
                  .set({
                    redemptionCount: sql`GREATEST(0, ${coupons.redemptionCount} - 1)`,
                  })
                  .where(eq(coupons.id, redemption.couponId))
              }

              if (redemptions.length > 0) {
                await tx
                  .delete(couponRedemptions)
                  .where(eq(couponRedemptions.orderId, orderId))
              }

              await tx
                .update(orders)
                .set({ status: 'cancelled', updatedAt: new Date() })
                .where(eq(orders.id, orderId))

              await tx
                .update(payments)
                .set({ status: 'failed', updatedAt: new Date() })
                .where(eq(payments.orderId, orderId))

              await tx.insert(orderEvents).values({
                orderId,
                status: 'cancelled',
                note: `Stripe Checkout session ${session.id} expired; reserved inventory released.`,
              })
            })
          }
        } else if (event.type === 'payment_intent.payment_failed') {
          const intent = event.data.object
          const [payment] = await db
            .select()
            .from(payments)
            .where(eq(payments.providerPaymentIntentId, intent.id))
            .limit(1)

          if (payment) {
            await db
              .update(payments)
              .set({ status: 'failed', updatedAt: new Date() })
              .where(eq(payments.id, payment.id))
            await db.insert(orderEvents).values({
              orderId: payment.orderId,
              status: 'pending',
              note: `Payment failed (${intent.last_payment_error?.message ?? 'unknown reason'}).`,
            })
          }
        } else if (event.type === 'charge.refunded') {
          const charge = event.data.object
          const intentId =
            typeof charge.payment_intent === 'string'
              ? charge.payment_intent
              : null
          if (intentId) {
            const [payment] = await db
              .select()
              .from(payments)
              .where(eq(payments.providerPaymentIntentId, intentId))
              .limit(1)

            if (payment) {
              await db.transaction(async (tx) => {
                await tx
                  .insert(refunds)
                  .values({
                    paymentId: payment.id,
                    providerRefundId: charge.id,
                    amountCents: charge.amount_refunded,
                    reason:
                      charge.refunds?.data[0]?.reason ?? 'stripe_refund',
                  })
                  .onConflictDoNothing({ target: refunds.providerRefundId })

                await tx
                  .update(payments)
                  .set({ status: 'refunded', updatedAt: new Date() })
                  .where(eq(payments.id, payment.id))
                await tx
                  .update(orders)
                  .set({ status: 'refunded', updatedAt: new Date() })
                  .where(eq(orders.id, payment.orderId))
                await tx.insert(orderEvents).values({
                  orderId: payment.orderId,
                  status: 'refunded',
                  note: `Stripe charge ${charge.id} refunded.`,
                })
              })
            }
          }
        }

        return new Response(JSON.stringify({ received: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      },
    },
  },
})
