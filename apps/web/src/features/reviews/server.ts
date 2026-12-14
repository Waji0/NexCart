import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { and, desc, eq, inArray } from '@nexcart/db'
import {
  orderItems,
  orders,
  reviewImages,
  reviews,
  users,
} from '@nexcart/db/schema'
import { getDb } from '../../lib/db'
import {
  getOptionalUserId,
  requireUserId,
} from '../account/account-helpers.server'

export interface ReviewImageItem {
  id: string
  url: string
  altText: string | null
}

export interface ProductReviewItem {
  id: string
  authorName: string
  rating: number
  title: string | null
  body: string
  status: 'pending' | 'approved' | 'rejected'
  isVerifiedPurchase: boolean
  images: ReviewImageItem[]
  createdAt: string
}

export interface ProductReviewsResponse {
  reviews: ProductReviewItem[]
  averageRating: number | null
  approvedCount: number
}

const productReviewsInputSchema = z.object({
  productId: z.string().uuid(),
})

const submitReviewSchema = z.object({
  productId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(120).optional().default(''),
  body: z.string().min(10, 'Review must be at least 10 characters').max(2000),
  imageUrls: z.array(z.string().url()).max(4).optional().default([]),
})

export const getProductReviewsFn = createServerFn({ method: 'GET' })
  .validator((raw: unknown) => productReviewsInputSchema.parse(raw))
  .handler(async ({ data }): Promise<ProductReviewsResponse> => {
    const db = getDb()
    const currentUserId = await getOptionalUserId()

    const rows = await db
      .select({
        review: reviews,
        authorName: users.name,
      })
      .from(reviews)
      .innerJoin(users, eq(users.id, reviews.userId))
      .where(eq(reviews.productId, data.productId))
      .orderBy(desc(reviews.createdAt))

    const visible = rows.filter(
      (r) =>
        r.review.status === 'approved' ||
        (currentUserId !== null && r.review.userId === currentUserId),
    )

    const visibleIds = visible.map((r) => r.review.id)
    const imageRows =
      visibleIds.length > 0
        ? await db
            .select()
            .from(reviewImages)
            .where(inArray(reviewImages.reviewId, visibleIds))
        : []

    const imagesByReview = new Map<string, ReviewImageItem[]>()
    for (const img of imageRows) {
      const list = imagesByReview.get(img.reviewId) ?? []
      list.push({ id: img.id, url: img.url, altText: img.altText })
      imagesByReview.set(img.reviewId, list)
    }

    const approved = rows.filter((r) => r.review.status === 'approved')
    const averageRating =
      approved.length > 0
        ? approved.reduce((sum, r) => sum + r.review.rating, 0) /
          approved.length
        : null

    return {
      reviews: visible.map((r) => ({
        id: r.review.id,
        authorName: r.authorName,
        rating: r.review.rating,
        title: r.review.title,
        body: r.review.body,
        status: r.review.status,
        isVerifiedPurchase: r.review.isVerifiedPurchase,
        images: imagesByReview.get(r.review.id) ?? [],
        createdAt: r.review.createdAt.toISOString(),
      })),
      averageRating,
      approvedCount: approved.length,
    }
  })

export const submitReviewFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => submitReviewSchema.parse(raw))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const db = getDb()

    const purchasedRows = await db
      .select({ id: orderItems.id })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(
        and(
          eq(orders.userId, userId),
          eq(orderItems.productId, data.productId),
        ),
      )
      .limit(1)

    const isVerifiedPurchase = purchasedRows.length > 0

    const [created] = await db
      .insert(reviews)
      .values({
        productId: data.productId,
        userId,
        rating: data.rating,
        title: data.title.trim() || null,
        body: data.body.trim(),
        status: 'pending',
        isVerifiedPurchase,
      })
      .returning()

    if (created && data.imageUrls.length > 0) {
      await db.insert(reviewImages).values(
        data.imageUrls.map((url) => ({
          reviewId: created.id,
          url,
          altText: data.title.trim() || 'Customer review photo',
        })),
      )
    }

    return {
      id: created?.id ?? '',
      status: 'pending' as const,
      isVerifiedPurchase,
    }
  })
