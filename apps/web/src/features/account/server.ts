import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { and, desc, eq, inArray, sql } from '@nexcart/db'
import {
  addresses,
  orderItems,
  orders,
  payments,
  users,
} from '@nexcart/db/schema'
import { logAuditEvent } from '../../lib/audit'
import { getDb } from '../../lib/db'
import { getOptionalUserId, requireUserId } from './account-helpers.server'
import type { AddressItem, OrderHistoryRow } from './types'

const updateProfileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(80),
  image: z.string().url('Must be a valid image URL').or(z.literal('')).optional(),
})

const saveAddressSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().max(40).optional().default('Home'),
  fullName: z.string().min(2, 'Full name is required'),
  line1: z.string().min(4, 'Street address is required'),
  line2: z.string().optional().default(''),
  city: z.string().min(2, 'City is required'),
  state: z.string().optional().default(''),
  postalCode: z.string().min(3, 'Postal code is required'),
  country: z.string().min(2).default('US'),
  phone: z.string().optional().default(''),
  isDefaultShipping: z.boolean().optional().default(false),
  isDefaultBilling: z.boolean().optional().default(false),
})

const addressIdSchema = z.object({
  id: z.string().uuid(),
})

export const updateProfileFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => updateProfileSchema.parse(raw))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const db = getDb()

    const [updated] = await db
      .update(users)
      .set({
        name: data.name.trim(),
        image: data.image ? data.image.trim() : null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning()

    await logAuditEvent({
      actorId: userId,
      action: 'profile.updated',
      entityType: 'user',
      entityId: userId,
      metadata: { name: data.name.trim() },
    })

    return {
      id: updated?.id ?? userId,
      name: updated?.name ?? data.name,
      image: updated?.image ?? null,
    }
  })

export const getAddressesFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AddressItem[]> => {
    const userId = await getOptionalUserId()
    if (!userId) return []

    const db = getDb()
    const rows = await db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, userId))
      .orderBy(desc(addresses.isDefaultShipping), desc(addresses.createdAt))

    return rows.map((row) => ({
      id: row.id,
      label: row.label,
      fullName: row.fullName,
      line1: row.line1,
      line2: row.line2,
      city: row.city,
      state: row.state,
      postalCode: row.postalCode,
      country: row.country,
      phone: row.phone,
      isDefaultShipping: row.isDefaultShipping,
      isDefaultBilling: row.isDefaultBilling,
    }))
  },
)

export const saveAddressFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => saveAddressSchema.parse(raw))
  .handler(async ({ data }): Promise<AddressItem> => {
    const userId = await requireUserId()
    const db = getDb()

    if (data.isDefaultShipping) {
      await db
        .update(addresses)
        .set({ isDefaultShipping: false })
        .where(eq(addresses.userId, userId))
    }

    if (data.isDefaultBilling) {
      await db
        .update(addresses)
        .set({ isDefaultBilling: false })
        .where(eq(addresses.userId, userId))
    }

    if (data.id) {
      const [updated] = await db
        .update(addresses)
        .set({
          label: data.label || null,
          fullName: data.fullName,
          line1: data.line1,
          line2: data.line2 || null,
          city: data.city,
          state: data.state || null,
          postalCode: data.postalCode,
          country: data.country,
          phone: data.phone || null,
          isDefaultShipping: data.isDefaultShipping,
          isDefaultBilling: data.isDefaultBilling,
          updatedAt: new Date(),
        })
        .where(and(eq(addresses.id, data.id), eq(addresses.userId, userId)))
        .returning()

      if (!updated) {
        throw new Error('Address not found.')
      }

      return {
        id: updated.id,
        label: updated.label,
        fullName: updated.fullName,
        line1: updated.line1,
        line2: updated.line2,
        city: updated.city,
        state: updated.state,
        postalCode: updated.postalCode,
        country: updated.country,
        phone: updated.phone,
        isDefaultShipping: updated.isDefaultShipping,
        isDefaultBilling: updated.isDefaultBilling,
      }
    }

    const [created] = await db
      .insert(addresses)
      .values({
        userId,
        label: data.label || null,
        fullName: data.fullName,
        line1: data.line1,
        line2: data.line2 || null,
        city: data.city,
        state: data.state || null,
        postalCode: data.postalCode,
        country: data.country,
        phone: data.phone || null,
        isDefaultShipping: data.isDefaultShipping,
        isDefaultBilling: data.isDefaultBilling,
      })
      .returning()

    if (!created) {
      throw new Error('Failed to save address.')
    }

    return {
      id: created.id,
      label: created.label,
      fullName: created.fullName,
      line1: created.line1,
      line2: created.line2,
      city: created.city,
      state: created.state,
      postalCode: created.postalCode,
      country: created.country,
      phone: created.phone,
      isDefaultShipping: created.isDefaultShipping,
      isDefaultBilling: created.isDefaultBilling,
    }
  })

export const deleteAddressFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => addressIdSchema.parse(raw))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const db = getDb()

    await db
      .delete(addresses)
      .where(and(eq(addresses.id, data.id), eq(addresses.userId, userId)))

    return { deleted: true }
  })

export const setDefaultAddressFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => addressIdSchema.parse(raw))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const db = getDb()

    await db
      .update(addresses)
      .set({ isDefaultShipping: false })
      .where(eq(addresses.userId, userId))

    await db
      .update(addresses)
      .set({ isDefaultShipping: true, updatedAt: new Date() })
      .where(and(eq(addresses.id, data.id), eq(addresses.userId, userId)))

    return { updated: true }
  })

export const getMyOrdersFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<OrderHistoryRow[]> => {
    const userId = await requireUserId()
    const db = getDb()

    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt))

    if (userOrders.length === 0) return []

    const orderIds = userOrders.map((o) => o.id)
    const [itemCounts, paymentRows] = await Promise.all([
      db
        .select({
          orderId: orderItems.orderId,
          count: sql<number>`coalesce(sum(${orderItems.quantity}), 0)::int`,
        })
        .from(orderItems)
        .where(inArray(orderItems.orderId, orderIds))
        .groupBy(orderItems.orderId),
      db.select().from(payments).where(inArray(payments.orderId, orderIds)),
    ])

    const countMap = new Map(itemCounts.map((c) => [c.orderId, Number(c.count)]))
    const paymentMap = new Map(paymentRows.map((p) => [p.orderId, p.status]))

    return userOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      currency: o.currency,
      totalCents: o.totalCents,
      itemCount: countMap.get(o.id) ?? 0,
      paymentStatus: paymentMap.get(o.id) ?? null,
      createdAt: o.createdAt.toISOString(),
    }))
  },
)
