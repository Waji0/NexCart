import crypto from 'node:crypto'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { and, desc, eq, inArray } from '@nexcart/db'
import { coupons, notifications, orders, reviews } from '@nexcart/db/schema'
import { getDb } from '../../lib/db'
import { requireUserId } from '../account/account-helpers.server'

export type LoyaltyTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum'

export interface RewardsSummary {
  balance: number
  lifetimeEarned: number
  redeemedCoins: number
  tier: LoyaltyTier
  nextTier: LoyaltyTier | null
  coinsToNextTier: number
  referralCode: string | null
  referralRedemptions: number
  activeRewardCoupons: Array<{
    code: string
    discountCents: number
    isUsed: boolean
  }>
}

const redeemSchema = z.object({
  tier: z.enum(['500', '1000']),
})

function computeTier(lifetimeEarned: number): {
  tier: LoyaltyTier
  nextTier: LoyaltyTier | null
  coinsToNextTier: number
} {
  if (lifetimeEarned >= 5000) {
    return { tier: 'Platinum', nextTier: null, coinsToNextTier: 0 }
  }
  if (lifetimeEarned >= 2000) {
    return {
      tier: 'Gold',
      nextTier: 'Platinum',
      coinsToNextTier: 5000 - lifetimeEarned,
    }
  }
  if (lifetimeEarned >= 500) {
    return {
      tier: 'Silver',
      nextTier: 'Gold',
      coinsToNextTier: 2000 - lifetimeEarned,
    }
  }
  return {
    tier: 'Bronze',
    nextTier: 'Silver',
    coinsToNextTier: 500 - lifetimeEarned,
  }
}

async function calculateUserRewards(userId: string): Promise<RewardsSummary> {
  const db = getDb()

  const [userOrders, userReviews, userNotifs] = await Promise.all([
    db
      .select({ totalCents: orders.totalCents, status: orders.status })
      .from(orders)
      .where(
        and(
          eq(orders.userId, userId),
          inArray(orders.status, ['paid', 'processing', 'shipped', 'delivered']),
        ),
      ),
    db
      .select({ id: reviews.id })
      .from(reviews)
      .where(and(eq(reviews.userId, userId), eq(reviews.status, 'approved'))),
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt)),
  ])

  const totalSpentCents = userOrders.reduce((sum, o) => sum + o.totalCents, 0)
  const orderCoins = Math.floor(totalSpentCents / 10) // 10 NexCoins per $1
  const reviewCoins = userReviews.length * 50
  const welcomeBonus = 100

  const referralNotif = userNotifs.find((n) => n.type === 'referral_code')
  const referralCode = referralNotif?.body ?? null

  let referralRedemptions = 0
  if (referralCode) {
    const [refCoupon] = await db
      .select({ redemptionCount: coupons.redemptionCount })
      .from(coupons)
      .where(eq(coupons.code, referralCode))
      .limit(1)
    referralRedemptions = refCoupon?.redemptionCount ?? 0
  }
  const referralCoins = referralRedemptions * 200

  const redemptionNotifs = userNotifs.filter(
    (n) => n.type === 'loyalty_redemption',
  )
  let redeemedCoins = 0
  const rewardCodes: string[] = []
  for (const n of redemptionNotifs) {
    const [coinsStr, code] = (n.body ?? '').split(':')
    const parsedCoins = Number.parseInt(coinsStr ?? '0', 10)
    if (!Number.isNaN(parsedCoins) && parsedCoins > 0) {
      redeemedCoins += parsedCoins
    }
    if (code) {
      rewardCodes.push(code)
    }
  }

  const rewardCouponRows =
    rewardCodes.length > 0
      ? await db
          .select({
            code: coupons.code,
            value: coupons.value,
            redemptionCount: coupons.redemptionCount,
            maxRedemptions: coupons.maxRedemptions,
          })
          .from(coupons)
          .where(inArray(coupons.code, rewardCodes))
      : []

  const lifetimeEarned = welcomeBonus + orderCoins + reviewCoins + referralCoins
  const balance = Math.max(0, lifetimeEarned - redeemedCoins)
  const tierInfo = computeTier(lifetimeEarned)

  return {
    balance,
    lifetimeEarned,
    redeemedCoins,
    ...tierInfo,
    referralCode,
    referralRedemptions,
    activeRewardCoupons: rewardCouponRows.map((c) => ({
      code: c.code,
      discountCents: c.value,
      isUsed: c.maxRedemptions !== null && c.redemptionCount >= c.maxRedemptions,
    })),
  }
}

export const getRewardsSummaryFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<RewardsSummary> => {
    const userId = await requireUserId()
    return calculateUserRewards(userId)
  },
)

export const redeemNexCoinsFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => redeemSchema.parse(raw))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const summary = await calculateUserRewards(userId)
    const cost = data.tier === '1000' ? 1000 : 500
    const discountCents = data.tier === '1000' ? 1000 : 500

    if (summary.balance < cost) {
      throw new Error(
        `You need ${cost} NexCoins to redeem this reward (current balance: ${summary.balance}).`,
      )
    }

    const code = `NXC-RWD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
    const db = getDb()

    await db.transaction(async (tx) => {
      await tx.insert(coupons).values({
        code,
        type: 'fixed_amount',
        value: discountCents,
        maxRedemptions: 1,
        isActive: true,
      })

      await tx.insert(notifications).values({
        userId,
        type: 'loyalty_redemption',
        title: `Redeemed ${cost} NexCoins for $${(discountCents / 100).toFixed(0)} off`,
        body: `${cost}:${code}`,
        isRead: true,
      })
    })

    return {
      code,
      discountCents,
      newBalance: summary.balance - cost,
    }
  })

export const ensureReferralCodeFn = createServerFn({ method: 'POST' }).handler(
  async () => {
    const userId = await requireUserId()
    const db = getDb()

    const [existing] = await db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.type, 'referral_code'),
        ),
      )
      .limit(1)

    if (existing?.body) {
      return { referralCode: existing.body }
    }

    const code = `REF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`

    await db.transaction(async (tx) => {
      await tx.insert(coupons).values({
        code,
        type: 'fixed_amount',
        value: 2000, // $20 off
        minOrderCents: 7500, // $75 min order
        isActive: true,
      })

      await tx.insert(notifications).values({
        userId,
        type: 'referral_code',
        title: 'Personal referral code created',
        body: code,
        isRead: true,
      })
    })

    return { referralCode: code }
  },
)
