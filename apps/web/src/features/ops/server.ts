import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { and, asc, desc, eq } from '@nexcart/db'
import { banners, featureFlags, notifications } from '@nexcart/db/schema'
import { logAuditEvent } from '../../lib/audit'
import { getDb } from '../../lib/db'
import { requireUserId } from '../account/account-helpers.server'
import { requireAdminUser } from '../admin/admin-helpers.server'

export interface FeatureFlagItem {
  id: string
  key: string
  description: string | null
  isEnabled: boolean
  updatedAt: string
}

export interface BannerItem {
  id: string
  title: string
  subtitle: string | null
  ctaLabel: string | null
  ctaHref: string | null
  isActive: boolean
  sortOrder: number
}

const upsertFlagSchema = z.object({
  key: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9_]+$/, 'Use lowercase letters, numbers, and underscores.'),
  description: z.string().max(200).optional().default(''),
  isEnabled: z.boolean(),
})

const saveBannerSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(2).max(120),
  subtitle: z.string().max(200).optional().default(''),
  ctaLabel: z.string().max(40).optional().default(''),
  ctaHref: z.string().max(200).optional().default(''),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
})

const deleteBannerSchema = z.object({
  id: z.string().uuid(),
})

const backInStockSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid(),
  productTitle: z.string().min(1).max(160),
  variantTitle: z.string().min(1).max(120),
})

export const getFeatureFlagsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<FeatureFlagItem[]> => {
    try {
      const db = getDb()
      const rows = await db
        .select()
        .from(featureFlags)
        .orderBy(asc(featureFlags.key))
      return rows.map((row) => ({
        id: row.id,
        key: row.key,
        description: row.description,
        isEnabled: row.isEnabled,
        updatedAt: row.updatedAt.toISOString(),
      }))
    } catch {
      return []
    }
  },
)

export const upsertFeatureFlagFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => upsertFlagSchema.parse(raw))
  .handler(async ({ data }) => {
    const actor = await requireAdminUser()
    const db = getDb()

    const [existing] = await db
      .select()
      .from(featureFlags)
      .where(eq(featureFlags.key, data.key))
      .limit(1)

    if (existing) {
      await db
        .update(featureFlags)
        .set({
          description: data.description || existing.description,
          isEnabled: data.isEnabled,
          updatedAt: new Date(),
        })
        .where(eq(featureFlags.id, existing.id))
    } else {
      await db.insert(featureFlags).values({
        key: data.key,
        description: data.description || null,
        isEnabled: data.isEnabled,
      })
    }

    await logAuditEvent({
      actorId: actor.id,
      action: 'admin.feature_flag.upsert',
      entityType: 'feature_flag',
      metadata: { key: data.key, isEnabled: data.isEnabled },
    })

    return { ok: true }
  })

export const getActiveBannersFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<BannerItem[]> => {
    try {
      const db = getDb()
      const rows = await db
        .select()
        .from(banners)
        .where(eq(banners.isActive, true))
        .orderBy(asc(banners.sortOrder), desc(banners.createdAt))
        .limit(5)

      return rows.map((row) => ({
        id: row.id,
        title: row.title,
        subtitle: row.subtitle,
        ctaLabel: row.ctaLabel,
        ctaHref: row.ctaHref,
        isActive: row.isActive,
        sortOrder: row.sortOrder,
      }))
    } catch {
      return []
    }
  },
)

export const getAllBannersFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<BannerItem[]> => {
    await requireAdminUser()
    const db = getDb()
    const rows = await db
      .select()
      .from(banners)
      .orderBy(asc(banners.sortOrder), desc(banners.createdAt))

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      subtitle: row.subtitle,
      ctaLabel: row.ctaLabel,
      ctaHref: row.ctaHref,
      isActive: row.isActive,
      sortOrder: row.sortOrder,
    }))
  },
)

export const saveBannerFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => saveBannerSchema.parse(raw))
  .handler(async ({ data }) => {
    const actor = await requireAdminUser()
    const db = getDb()

    if (data.id) {
      await db
        .update(banners)
        .set({
          title: data.title.trim(),
          subtitle: data.subtitle.trim() || null,
          ctaLabel: data.ctaLabel.trim() || null,
          ctaHref: data.ctaHref.trim() || null,
          isActive: data.isActive,
          sortOrder: data.sortOrder,
        })
        .where(eq(banners.id, data.id))
    } else {
      await db.insert(banners).values({
        title: data.title.trim(),
        subtitle: data.subtitle.trim() || null,
        ctaLabel: data.ctaLabel.trim() || null,
        ctaHref: data.ctaHref.trim() || null,
        isActive: data.isActive,
        sortOrder: data.sortOrder,
      })
    }

    await logAuditEvent({
      actorId: actor.id,
      action: 'admin.banner.save',
      entityType: 'banner',
      metadata: { title: data.title, isActive: data.isActive },
    })

    return { ok: true }
  })

export const deleteBannerFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => deleteBannerSchema.parse(raw))
  .handler(async ({ data }) => {
    const actor = await requireAdminUser()
    const db = getDb()

    await db.delete(banners).where(eq(banners.id, data.id))
    await logAuditEvent({
      actorId: actor.id,
      action: 'admin.banner.delete',
      entityType: 'banner',
      entityId: data.id,
    })

    return { ok: true }
  })

export const subscribeBackInStockFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => backInStockSchema.parse(raw))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const db = getDb()
    const alertTitle = `Back-in-stock alert: ${data.productTitle} (${data.variantTitle})`

    const [existing] = await db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.type, 'back_in_stock'),
          eq(notifications.body, data.variantId),
        ),
      )
      .limit(1)

    if (existing) {
      return { subscribed: true, alreadySubscribed: true }
    }

    await db.insert(notifications).values({
      userId,
      type: 'back_in_stock',
      title: alertTitle,
      body: data.variantId,
      isRead: false,
    })

    return { subscribed: true, alreadySubscribed: false }
  })
