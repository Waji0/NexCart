import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { asc, desc, eq, inArray, sql } from '@nexcart/db'
import {
  auditLogs,
  cartItems,
  carts,
  categories,
  coupons,
  inventoryRecords,
  orderEvents,
  orderItems,
  orders,
  payments,
  productImages,
  products,
  productVariants,
  refunds,
  reviews,
  shipments,
  users,
} from '@nexcart/db/schema'
import { sendAbandonedCartEmail } from '@nexcart/email'
import { logAuditEvent } from '../../lib/audit'
import { getDb } from '../../lib/db'
import { getStripeClient } from '../../lib/stripe.server'
import { requireAdminUser } from './admin-helpers.server'
import type {
  AdminAnalyticsData,
  AdminAuditLogRow,
  AdminCouponRow,
  AdminCustomerRow,
  AdminOrderRow,
  AdminProductRow,
  AdminReviewRow,
} from './types'

const saveProductSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(2, 'Title is required'),
  slug: z.string().min(2, 'Slug is required'),
  categoryId: z.string().uuid().nullable().optional(),
  brand: z.string().optional().default(''),
  status: z.enum(['draft', 'active', 'archived']).default('active'),
  badge: z
    .enum([
      'new',
      'sale',
      'featured',
      'limited_stock',
      'backorder',
      'preorder',
    ])
    .nullable()
    .optional(),
  basePriceCents: z.number().int().min(0),
  compareAtPriceCents: z.number().int().min(0).nullable().optional(),
  shortDescription: z.string().optional().default(''),
  descriptionMarkdown: z.string().optional().default(''),
  imageUrl: z.string().url().or(z.literal('')).optional().default(''),
  sku: z.string().min(2, 'SKU is required'),
  stock: z.number().int().min(0).default(0),
})

const updateStockSchema = z.object({
  variantId: z.string().uuid(),
  quantityAvailable: z.number().int().min(0),
})

const archiveProductSchema = z.object({
  productId: z.string().uuid(),
})

const updateOrderStatusSchema = z.object({
  orderId: z.string().uuid(),
  status: z.enum([
    'pending',
    'paid',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
    'refunded',
  ]),
  trackingNumber: z.string().optional().default(''),
  note: z.string().optional().default(''),
})

const createCouponSchema = z.object({
  code: z.string().min(3, 'Code must be at least 3 characters').max(32),
  type: z.enum(['percentage', 'fixed_amount', 'free_shipping']),
  value: z.number().int().min(0),
  minOrderCents: z.number().int().min(0).nullable().optional(),
  maxRedemptions: z.number().int().min(1).nullable().optional(),
})

const toggleCouponSchema = z.object({
  couponId: z.string().uuid(),
  isActive: z.boolean(),
})

const moderateReviewSchema = z.object({
  reviewId: z.string().uuid(),
  status: z.enum(['approved', 'rejected']),
})

export const getAdminAnalyticsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AdminAnalyticsData> => {
    await requireAdminUser()
    const db = getDb()

    const [
      allOrders,
      allProducts,
      allUsers,
      pendingReviewRows,
      lowStockRows,
      allCategories,
    ] = await Promise.all([
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(products),
      db.select({ id: users.id }).from(users),
      db
        .select({ id: reviews.id })
        .from(reviews)
        .where(eq(reviews.status, 'pending')),
      db
        .select({
          variantId: productVariants.id,
          productTitle: products.title,
          variantTitle: productVariants.title,
          sku: productVariants.sku,
          quantityAvailable: inventoryRecords.quantityAvailable,
          lowStockThreshold: inventoryRecords.lowStockThreshold,
        })
        .from(inventoryRecords)
        .innerJoin(
          productVariants,
          eq(productVariants.id, inventoryRecords.variantId),
        )
        .innerJoin(products, eq(products.id, productVariants.productId))
        .orderBy(asc(inventoryRecords.quantityAvailable)),
      db.select().from(categories).orderBy(asc(categories.sortOrder)),
    ])

    const paidOrders = allOrders.filter(
      (o) => o.status !== 'cancelled' && o.status !== 'refunded',
    )
    const totalRevenueCents = paidOrders.reduce(
      (sum, o) => sum + o.totalCents,
      0,
    )
    const activeProducts = allProducts.filter(
      (p) => p.status === 'active',
    ).length
    const lowStockItems = lowStockRows.filter(
      (item) => item.quantityAvailable <= item.lowStockThreshold,
    )

    // 7-day daily revenue & orders series
    const today = new Date()
    const dayBuckets = new Map<
      string,
      { dateLabel: string; revenueCents: number; orders: number }
    >()
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(today.getDate() - i)
      const key = d.toISOString().slice(0, 10)
      const label = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })
      dayBuckets.set(key, { dateLabel: label, revenueCents: 0, orders: 0 })
    }

    for (const order of paidOrders) {
      const key = order.createdAt.toISOString().slice(0, 10)
      const bucket = dayBuckets.get(key)
      if (bucket) {
        bucket.revenueCents += order.totalCents
        bucket.orders += 1
      }
    }

    const catCountMap = new Map<string, number>()
    for (const p of allProducts) {
      if (p.categoryId) {
        catCountMap.set(p.categoryId, (catCountMap.get(p.categoryId) ?? 0) + 1)
      }
    }

    const categoryBreakdown = allCategories.map((c) => ({
      name: c.name,
      productCount: catCountMap.get(c.id) ?? 0,
    }))

    return {
      totalRevenueCents,
      totalOrders: allOrders.length,
      activeProducts,
      totalCustomers: allUsers.length,
      pendingReviews: pendingReviewRows.length,
      lowStockCount: lowStockItems.length,
      dailySeries: Array.from(dayBuckets.values()),
      categoryBreakdown,
      lowStockItems: lowStockItems.slice(0, 8),
      recentOrders: allOrders.slice(0, 5).map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        email: o.guestEmail ?? 'Account user',
        status: o.status,
        totalCents: o.totalCents,
        currency: o.currency,
        createdAt: o.createdAt.toISOString(),
      })),
    }
  },
)

export const getAdminProductsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AdminProductRow[]> => {
    await requireAdminUser()
    const db = getDb()

    const [productRows, catRows, variantRows, imageRows] = await Promise.all([
      db.select().from(products).orderBy(desc(products.updatedAt)),
      db.select().from(categories),
      db
        .select({
          variant: productVariants,
          inventory: inventoryRecords,
        })
        .from(productVariants)
        .leftJoin(
          inventoryRecords,
          eq(inventoryRecords.variantId, productVariants.id),
        )
        .orderBy(desc(productVariants.isDefault)),
      db
        .select()
        .from(productImages)
        .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder)),
    ])

    const catMap = new Map(catRows.map((c) => [c.id, c.name]))
    const imageMap = new Map<string, string>()
    for (const img of imageRows) {
      if (!imageMap.has(img.productId)) {
        imageMap.set(img.productId, img.url)
      }
    }

    const variantMap = new Map<
      string,
      { defaultVariantId: string; defaultSku: string; totalStock: number }
    >()
    for (const row of variantRows) {
      const qty = row.inventory?.quantityAvailable ?? 0
      const existing = variantMap.get(row.variant.productId)
      if (!existing) {
        variantMap.set(row.variant.productId, {
          defaultVariantId: row.variant.id,
          defaultSku: row.variant.sku,
          totalStock: qty,
        })
      } else {
        existing.totalStock += qty
      }
    }

    return productRows.map((p) => {
      const vInfo = variantMap.get(p.id)
      return {
        id: p.id,
        title: p.title,
        slug: p.slug,
        categoryId: p.categoryId,
        categoryName: p.categoryId ? (catMap.get(p.categoryId) ?? null) : null,
        brand: p.brand,
        status: p.status,
        badge: p.badge,
        basePriceCents: p.basePriceCents,
        compareAtPriceCents: p.compareAtPriceCents,
        shortDescription: p.shortDescription,
        descriptionMarkdown: p.descriptionMarkdown,
        primaryImageUrl: imageMap.get(p.id) ?? null,
        defaultVariantId: vInfo?.defaultVariantId ?? null,
        defaultSku: vInfo?.defaultSku ?? null,
        totalStock: vInfo?.totalStock ?? 0,
        updatedAt: p.updatedAt.toISOString(),
      }
    })
  },
)

export const saveAdminProductFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => saveProductSchema.parse(raw))
  .handler(async ({ data }) => {
    const actor = await requireAdminUser()
    const db = getDb()

    const cleanSlug = data.slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')

    if (data.id) {
      const [updated] = await db
        .update(products)
        .set({
          title: data.title.trim(),
          slug: cleanSlug,
          categoryId: data.categoryId ?? null,
          brand: data.brand.trim() || null,
          status: data.status,
          badge: data.badge ?? null,
          basePriceCents: data.basePriceCents,
          compareAtPriceCents: data.compareAtPriceCents ?? null,
          shortDescription: data.shortDescription.trim() || null,
          descriptionMarkdown: data.descriptionMarkdown.trim() || null,
          updatedAt: new Date(),
        })
        .where(eq(products.id, data.id))
        .returning()

      if (data.imageUrl) {
        const existingImgs = await db
          .select()
          .from(productImages)
          .where(eq(productImages.productId, data.id))
          .limit(1)
        if (existingImgs[0]) {
          await db
            .update(productImages)
            .set({ url: data.imageUrl })
            .where(eq(productImages.id, existingImgs[0].id))
        } else {
          await db.insert(productImages).values({
            productId: data.id,
            url: data.imageUrl,
            altText: data.title.trim(),
            isPrimary: true,
          })
        }
      }

      await logAuditEvent({
        actorId: actor.id,
        action: 'product.updated',
        entityType: 'product',
        entityId: data.id,
        metadata: { title: data.title, status: data.status },
      })

      return { id: updated?.id ?? data.id }
    }

    const createdId = await db.transaction(async (tx) => {
      const [product] = await tx
        .insert(products)
        .values({
          title: data.title.trim(),
          slug: cleanSlug,
          categoryId: data.categoryId ?? null,
          brand: data.brand.trim() || null,
          status: data.status,
          badge: data.badge ?? null,
          basePriceCents: data.basePriceCents,
          compareAtPriceCents: data.compareAtPriceCents ?? null,
          shortDescription: data.shortDescription.trim() || null,
          descriptionMarkdown: data.descriptionMarkdown.trim() || null,
          seoTitle: `${data.title.trim()} | NexCart`,
          seoDescription: data.shortDescription.trim() || null,
        })
        .returning()

      if (!product) {
        throw new Error('Failed to create product.')
      }

      if (data.imageUrl) {
        await tx.insert(productImages).values({
          productId: product.id,
          url: data.imageUrl,
          altText: product.title,
          isPrimary: true,
        })
      }

      const [variant] = await tx
        .insert(productVariants)
        .values({
          productId: product.id,
          sku: data.sku.trim().toUpperCase(),
          title: 'Default',
          priceCents: data.basePriceCents,
          compareAtPriceCents: data.compareAtPriceCents ?? null,
          isDefault: true,
        })
        .returning()

      if (variant) {
        await tx.insert(inventoryRecords).values({
          variantId: variant.id,
          quantityAvailable: data.stock,
          lowStockThreshold: 5,
        })
      }

      return product.id
    })

    await logAuditEvent({
      actorId: actor.id,
      action: 'product.created',
      entityType: 'product',
      entityId: createdId,
      metadata: { title: data.title, sku: data.sku },
    })

    return { id: createdId }
  })

export const updateAdminStockFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => updateStockSchema.parse(raw))
  .handler(async ({ data }) => {
    const actor = await requireAdminUser()
    const db = getDb()

    await db
      .update(inventoryRecords)
      .set({
        quantityAvailable: data.quantityAvailable,
        updatedAt: new Date(),
      })
      .where(eq(inventoryRecords.variantId, data.variantId))

    await logAuditEvent({
      actorId: actor.id,
      action: 'inventory.updated',
      entityType: 'product_variant',
      entityId: data.variantId,
      metadata: { quantityAvailable: data.quantityAvailable },
    })

    return { updated: true }
  })

export const archiveAdminProductFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => archiveProductSchema.parse(raw))
  .handler(async ({ data }) => {
    const actor = await requireAdminUser()
    const db = getDb()

    await db
      .update(products)
      .set({ status: 'archived', updatedAt: new Date() })
      .where(eq(products.id, data.productId))

    await logAuditEvent({
      actorId: actor.id,
      action: 'product.archived',
      entityType: 'product',
      entityId: data.productId,
    })

    return { archived: true }
  })

export const getAdminOrdersFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AdminOrderRow[]> => {
    await requireAdminUser()
    const db = getDb()

    const orderRows = await db
      .select()
      .from(orders)
      .orderBy(desc(orders.createdAt))

    if (orderRows.length === 0) return []

    const orderIds = orderRows.map((o) => o.id)
    const itemCounts = await db
      .select({
        orderId: orderItems.orderId,
        count: sql<number>`coalesce(sum(${orderItems.quantity}), 0)::int`,
      })
      .from(orderItems)
      .where(inArray(orderItems.orderId, orderIds))
      .groupBy(orderItems.orderId)

    const countMap = new Map(itemCounts.map((c) => [c.orderId, Number(c.count)]))

    return orderRows.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerEmail: o.guestEmail ?? 'Account user',
      status: o.status,
      totalCents: o.totalCents,
      currency: o.currency,
      itemCount: countMap.get(o.id) ?? 0,
      trackingNumber: o.trackingNumber,
      createdAt: o.createdAt.toISOString(),
    }))
  },
)

export const updateAdminOrderStatusFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => updateOrderStatusSchema.parse(raw))
  .handler(async ({ data }) => {
    const actor = await requireAdminUser()
    const db = getDb()

    await db.transaction(async (tx) => {
      await tx
        .update(orders)
        .set({
          status: data.status,
          trackingNumber: data.trackingNumber.trim() || undefined,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, data.orderId))

      await tx.insert(orderEvents).values({
        orderId: data.orderId,
        status: data.status,
        note: data.note.trim() || `Status updated to ${data.status} by admin.`,
        actorId: actor.id,
      })

      if (data.status === 'shipped' && data.trackingNumber.trim()) {
        await tx.insert(shipments).values({
          orderId: data.orderId,
          carrier: 'Standard Carrier',
          trackingNumber: data.trackingNumber.trim(),
          shippedAt: new Date(),
        })
      }
    })

    await logAuditEvent({
      actorId: actor.id,
      action: 'order.status_updated',
      entityType: 'order',
      entityId: data.orderId,
      metadata: { status: data.status, trackingNumber: data.trackingNumber },
    })

    return { updated: true }
  })

export const getAdminCouponsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AdminCouponRow[]> => {
    await requireAdminUser()
    const db = getDb()

    const rows = await db
      .select()
      .from(coupons)
      .orderBy(desc(coupons.createdAt))

    return rows.map((c) => ({
      id: c.id,
      code: c.code,
      type: c.type,
      value: c.value,
      minOrderCents: c.minOrderCents,
      maxRedemptions: c.maxRedemptions,
      redemptionCount: c.redemptionCount,
      isActive: c.isActive,
      createdAt: c.createdAt.toISOString(),
    }))
  },
)

export const createAdminCouponFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => createCouponSchema.parse(raw))
  .handler(async ({ data }) => {
    const actor = await requireAdminUser()
    const db = getDb()
    const normalizedCode = data.code.trim().toUpperCase()

    const [created] = await db
      .insert(coupons)
      .values({
        code: normalizedCode,
        type: data.type,
        value: data.value,
        minOrderCents: data.minOrderCents ?? null,
        maxRedemptions: data.maxRedemptions ?? null,
        isActive: true,
      })
      .returning()

    await logAuditEvent({
      actorId: actor.id,
      action: 'coupon.created',
      entityType: 'coupon',
      entityId: created?.id ?? null,
      metadata: { code: normalizedCode, type: data.type, value: data.value },
    })

    return { id: created?.id ?? '' }
  })

export const toggleAdminCouponFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => toggleCouponSchema.parse(raw))
  .handler(async ({ data }) => {
    const actor = await requireAdminUser()
    const db = getDb()

    await db
      .update(coupons)
      .set({ isActive: data.isActive })
      .where(eq(coupons.id, data.couponId))

    await logAuditEvent({
      actorId: actor.id,
      action: 'coupon.toggled',
      entityType: 'coupon',
      entityId: data.couponId,
      metadata: { isActive: data.isActive },
    })

    return { updated: true }
  })

export const getAdminReviewsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AdminReviewRow[]> => {
    await requireAdminUser()
    const db = getDb()

    const rows = await db
      .select({
        review: reviews,
        productTitle: products.title,
        productSlug: products.slug,
        authorName: users.name,
        authorEmail: users.email,
      })
      .from(reviews)
      .innerJoin(products, eq(products.id, reviews.productId))
      .innerJoin(users, eq(users.id, reviews.userId))
      .orderBy(desc(reviews.createdAt))

    return rows.map((r) => ({
      id: r.review.id,
      productTitle: r.productTitle,
      productSlug: r.productSlug,
      authorName: r.authorName,
      authorEmail: r.authorEmail,
      rating: r.review.rating,
      title: r.review.title,
      body: r.review.body,
      status: r.review.status,
      isVerifiedPurchase: r.review.isVerifiedPurchase,
      createdAt: r.review.createdAt.toISOString(),
    }))
  },
)

export const moderateAdminReviewFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => moderateReviewSchema.parse(raw))
  .handler(async ({ data }) => {
    const actor = await requireAdminUser()
    const db = getDb()

    await db
      .update(reviews)
      .set({ status: data.status, updatedAt: new Date() })
      .where(eq(reviews.id, data.reviewId))

    await logAuditEvent({
      actorId: actor.id,
      action: `review.${data.status}`,
      entityType: 'review',
      entityId: data.reviewId,
    })

    return { updated: true }
  })

export const getAdminCustomersFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AdminCustomerRow[]> => {
    await requireAdminUser()
    const db = getDb()

    const [userRows, orderStats] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)),
      db
        .select({
          userId: orders.userId,
          count: sql<number>`count(*)::int`,
          spent: sql<number>`coalesce(sum(${orders.totalCents}), 0)::int`,
        })
        .from(orders)
        .groupBy(orders.userId),
    ])

    const statsMap = new Map(
      orderStats
        .filter((s) => s.userId !== null)
        .map((s) => [
          s.userId as string,
          { count: Number(s.count), spent: Number(s.spent) },
        ]),
    )

    return userRows.map((u) => {
      const stat = statsMap.get(u.id)
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        orderCount: stat?.count ?? 0,
        totalSpentCents: stat?.spent ?? 0,
        createdAt: u.createdAt.toISOString(),
      }
    })
  },
)

export const getAdminAuditLogsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AdminAuditLogRow[]> => {
    await requireAdminUser()
    const db = getDb()

    const rows = await db
      .select({
        log: auditLogs,
        actorEmail: users.email,
      })
      .from(auditLogs)
      .leftJoin(users, eq(users.id, auditLogs.actorId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(100)

    return rows.map((r) => ({
      id: r.log.id,
      actorEmail: r.actorEmail,
      action: r.log.action,
      entityType: r.log.entityType,
      entityId: r.log.entityId,
      metadataJson: r.log.metadata ? JSON.stringify(r.log.metadata) : null,
      createdAt: r.log.createdAt.toISOString(),
    }))
  },
)

const bulkUpdateProductsSchema = z.object({
  productIds: z.array(z.string().uuid()).min(1).max(100),
  status: z.enum(['draft', 'active', 'archived']).optional(),
  priceAdjustmentPct: z.number().min(-90).max(500).optional(),
})

export const bulkUpdateAdminProductsFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => bulkUpdateProductsSchema.parse(raw))
  .handler(async ({ data }) => {
    const actor = await requireAdminUser()
    const db = getDb()

    await db.transaction(async (tx) => {
      if (data.status) {
        await tx
          .update(products)
          .set({ status: data.status, updatedAt: new Date() })
          .where(inArray(products.id, data.productIds))
      }

      if (
        data.priceAdjustmentPct !== undefined &&
        data.priceAdjustmentPct !== 0
      ) {
        const multiplier = 1 + data.priceAdjustmentPct / 100
        const targetProducts = await tx
          .select({ id: products.id, basePriceCents: products.basePriceCents })
          .from(products)
          .where(inArray(products.id, data.productIds))

        for (const p of targetProducts) {
          const nextBase = Math.max(100, Math.round(p.basePriceCents * multiplier))
          await tx
            .update(products)
            .set({ basePriceCents: nextBase, updatedAt: new Date() })
            .where(eq(products.id, p.id))
        }

        const targetVariants = await tx
          .select({ id: productVariants.id, priceCents: productVariants.priceCents })
          .from(productVariants)
          .where(inArray(productVariants.productId, data.productIds))

        for (const v of targetVariants) {
          const nextPrice = Math.max(100, Math.round(v.priceCents * multiplier))
          await tx
            .update(productVariants)
            .set({ priceCents: nextPrice, updatedAt: new Date() })
            .where(eq(productVariants.id, v.id))
        }
      }
    })

    await logAuditEvent({
      actorId: actor.id,
      action: 'admin.products.bulk_update',
      entityType: 'product',
      metadata: {
        count: data.productIds.length,
        status: data.status ?? null,
        priceAdjustmentPct: data.priceAdjustmentPct ?? null,
      },
    })

    return { updatedCount: data.productIds.length }
  })

const refundOrderSchema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().max(200).optional().default('Admin-initiated refund'),
})

export const refundAdminOrderFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => refundOrderSchema.parse(raw))
  .handler(async ({ data }) => {
    const actor = await requireAdminUser()
    const db = getDb()

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, data.orderId))
      .limit(1)

    if (!order) {
      throw new Error('Order not found.')
    }
    if (order.status === 'refunded') {
      throw new Error('Order is already refunded.')
    }

    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, order.id))
      .limit(1)

    let providerRefundId: string | null = null
    const stripe = getStripeClient()
    if (
      stripe &&
      payment?.provider === 'stripe' &&
      payment.providerPaymentIntentId
    ) {
      const stripeRefund = await stripe.refunds.create({
        payment_intent: payment.providerPaymentIntentId,
      })
      providerRefundId = stripeRefund.id
    }

    await db.transaction(async (tx) => {
      if (payment) {
        await tx
          .insert(refunds)
          .values({
            paymentId: payment.id,
            providerRefundId:
              providerRefundId ?? `local-refund-${order.id}-${Date.now()}`,
            amountCents: payment.amountCents,
            reason: data.reason,
          })
          .onConflictDoNothing({ target: refunds.providerRefundId })

        await tx
          .update(payments)
          .set({ status: 'refunded', updatedAt: new Date() })
          .where(eq(payments.id, payment.id))
      }

      await tx
        .update(orders)
        .set({ status: 'refunded', updatedAt: new Date() })
        .where(eq(orders.id, order.id))

      await tx.insert(orderEvents).values({
        orderId: order.id,
        status: 'refunded',
        note: `${data.reason}${providerRefundId ? ` (Stripe ${providerRefundId})` : ''}`,
        actorId: actor.id,
      })
    })

    await logAuditEvent({
      actorId: actor.id,
      action: 'admin.order.refund',
      entityType: 'order',
      entityId: order.id,
      metadata: {
        orderNumber: order.orderNumber,
        amountCents: order.totalCents,
        providerRefundId,
      },
    })

    return { ok: true, providerRefundId }
  })

export interface AdminAbandonedCartRow {
  cartId: string
  customerEmail: string | null
  customerName: string | null
  itemCount: number
  subtotalCents: number
  currency: string
  updatedAt: string
  items: Array<{
    productTitle: string
    quantity: number
    unitPriceCents: number
  }>
}

export const getAdminAbandonedCartsFn = createServerFn({
  method: 'GET',
}).handler(async (): Promise<AdminAbandonedCartRow[]> => {
  await requireAdminUser()
  const db = getDb()

  const cartRows = await db
    .select({
      cart: carts,
      userName: users.name,
      userEmail: users.email,
    })
    .from(carts)
    .leftJoin(users, eq(users.id, carts.userId))
    .orderBy(desc(carts.updatedAt))
    .limit(50)

  if (cartRows.length === 0) return []

  const cartIds = cartRows.map((c) => c.cart.id)
  const itemRows = await db
    .select({
      cartId: cartItems.cartId,
      quantity: cartItems.quantity,
      unitPriceCents: cartItems.unitPriceCents,
      productTitle: products.title,
    })
    .from(cartItems)
    .innerJoin(products, eq(products.id, cartItems.productId))
    .where(inArray(cartItems.cartId, cartIds))

  const itemsByCart = new Map<
    string,
    Array<{ productTitle: string; quantity: number; unitPriceCents: number }>
  >()
  for (const row of itemRows) {
    const list = itemsByCart.get(row.cartId) ?? []
    list.push({
      productTitle: row.productTitle,
      quantity: row.quantity,
      unitPriceCents: row.unitPriceCents,
    })
    itemsByCart.set(row.cartId, list)
  }

  return cartRows
    .map((entry) => {
      const items = itemsByCart.get(entry.cart.id) ?? []
      const itemCount = items.reduce((sum, i) => sum + i.quantity, 0)
      const subtotalCents = items.reduce(
        (sum, i) => sum + i.unitPriceCents * i.quantity,
        0,
      )
      return {
        cartId: entry.cart.id,
        customerEmail: entry.userEmail ?? null,
        customerName: entry.userName ?? null,
        itemCount,
        subtotalCents,
        currency: entry.cart.currency,
        updatedAt: entry.cart.updatedAt.toISOString(),
        items,
      }
    })
    .filter((c) => c.itemCount > 0)
})

const sendRecoverySchema = z.object({
  cartId: z.string().uuid(),
  couponCode: z.string().max(40).optional().default(''),
})

export const sendCartRecoveryEmailFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => sendRecoverySchema.parse(raw))
  .handler(async ({ data }) => {
    const actor = await requireAdminUser()
    const db = getDb()

    const [cartRow] = await db
      .select({
        cart: carts,
        userName: users.name,
        userEmail: users.email,
      })
      .from(carts)
      .leftJoin(users, eq(users.id, carts.userId))
      .where(eq(carts.id, data.cartId))
      .limit(1)

    if (!cartRow?.userEmail) {
      throw new Error('Cannot send recovery email to an anonymous cart.')
    }

    const items = await db
      .select({
        productTitle: products.title,
        quantity: cartItems.quantity,
        unitPriceCents: cartItems.unitPriceCents,
      })
      .from(cartItems)
      .innerJoin(products, eq(products.id, cartItems.productId))
      .where(eq(cartItems.cartId, cartRow.cart.id))

    if (items.length === 0) {
      throw new Error('This cart is now empty.')
    }

    const subtotalCents = items.reduce(
      (sum, i) => sum + i.unitPriceCents * i.quantity,
      0,
    )
    const appUrl = (process.env.APP_URL ?? 'http://localhost:3000').replace(
      /\/+$/,
      '',
    )

    const result = await sendAbandonedCartEmail({
      to: cartRow.userEmail,
      customerName: cartRow.userName ?? 'there',
      checkoutUrl: `${appUrl}/checkout`,
      currency: cartRow.cart.currency,
      subtotalCents,
      couponCode: data.couponCode.trim() || null,
      items,
    })

    await logAuditEvent({
      actorId: actor.id,
      action: 'admin.cart.recovery_email_sent',
      entityType: 'cart',
      entityId: cartRow.cart.id,
      metadata: {
        to: cartRow.userEmail,
        couponCode: data.couponCode.trim() || null,
        mode: result.mode,
      },
    })

    return result
  })
