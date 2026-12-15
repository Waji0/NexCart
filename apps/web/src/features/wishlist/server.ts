import crypto from 'node:crypto'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { and, asc, desc, eq, inArray } from '@nexcart/db'
import {
  cartItems,
  productImages,
  products,
  users,
  wishlistItems,
  wishlists,
} from '@nexcart/db/schema'
import { getDb } from '../../lib/db'
import {
  getOptionalUserId,
  requireUserId,
} from '../account/account-helpers.server'
import { resolveCartId } from '../cart/cart-helpers.server'

export interface WishlistProductItem {
  wishlistItemId: string
  productId: string
  title: string
  slug: string
  basePriceCents: number
  compareAtPriceCents: number | null
  currency: string
  imageUrl: string | null
  addedAt: string
}

const productIdSchema = z.object({
  productId: z.string().uuid(),
})

const cartItemIdSchema = z.object({
  cartItemId: z.string().uuid(),
})

export const getWishlistFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<WishlistProductItem[]> => {
    const userId = await getOptionalUserId()
    if (!userId) return []

    const db = getDb()
    const [wishlist] = await db
      .select()
      .from(wishlists)
      .where(eq(wishlists.userId, userId))
      .limit(1)

    if (!wishlist) return []

    const rows = await db
      .select({
        item: wishlistItems,
        product: products,
      })
      .from(wishlistItems)
      .innerJoin(products, eq(products.id, wishlistItems.productId))
      .where(eq(wishlistItems.wishlistId, wishlist.id))
      .orderBy(desc(wishlistItems.addedAt))

    if (rows.length === 0) return []

    const productIds = rows.map((r) => r.product.id)
    const images = await db
      .select()
      .from(productImages)
      .where(inArray(productImages.productId, productIds))
      .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder))

    const imageMap = new Map<string, string>()
    for (const img of images) {
      if (!imageMap.has(img.productId)) {
        imageMap.set(img.productId, img.url)
      }
    }

    return rows.map(({ item, product }) => ({
      wishlistItemId: item.id,
      productId: product.id,
      title: product.title,
      slug: product.slug,
      basePriceCents: product.basePriceCents,
      compareAtPriceCents: product.compareAtPriceCents,
      currency: product.currency,
      imageUrl: imageMap.get(product.id) ?? null,
      addedAt: item.addedAt.toISOString(),
    }))
  },
)

export const toggleWishlistFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => productIdSchema.parse(raw))
  .handler(async ({ data }): Promise<{ saved: boolean }> => {
    const userId = await requireUserId()
    const db = getDb()

    let [wishlist] = await db
      .select()
      .from(wishlists)
      .where(eq(wishlists.userId, userId))
      .limit(1)

    if (!wishlist) {
      const [created] = await db
        .insert(wishlists)
        .values({ userId, name: 'Saved Items' })
        .returning()
      wishlist = created
    }

    if (!wishlist) {
      throw new Error('Could not initialize wishlist.')
    }

    const [existing] = await db
      .select()
      .from(wishlistItems)
      .where(
        and(
          eq(wishlistItems.wishlistId, wishlist.id),
          eq(wishlistItems.productId, data.productId),
        ),
      )
      .limit(1)

    if (existing) {
      await db.delete(wishlistItems).where(eq(wishlistItems.id, existing.id))
      return { saved: false }
    }

    await db.insert(wishlistItems).values({
      wishlistId: wishlist.id,
      productId: data.productId,
    })

    return { saved: true }
  })

export const moveCartItemToWishlistFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => cartItemIdSchema.parse(raw))
  .handler(async ({ data }): Promise<{ moved: boolean }> => {
    const userId = await requireUserId()
    const cartId = await resolveCartId(false)
    if (!cartId) {
      throw new Error('Cart not found.')
    }

    const db = getDb()
    const [cartItem] = await db
      .select()
      .from(cartItems)
      .where(
        and(eq(cartItems.id, data.cartItemId), eq(cartItems.cartId, cartId)),
      )
      .limit(1)

    if (!cartItem) {
      throw new Error('Cart item not found.')
    }

    let [wishlist] = await db
      .select()
      .from(wishlists)
      .where(eq(wishlists.userId, userId))
      .limit(1)

    if (!wishlist) {
      const [created] = await db
        .insert(wishlists)
        .values({ userId, name: 'Saved Items' })
        .returning()
      wishlist = created
    }

    if (wishlist) {
      const [existing] = await db
        .select()
        .from(wishlistItems)
        .where(
          and(
            eq(wishlistItems.wishlistId, wishlist.id),
            eq(wishlistItems.productId, cartItem.productId),
          ),
        )
        .limit(1)

      if (!existing) {
        await db.insert(wishlistItems).values({
          wishlistId: wishlist.id,
          productId: cartItem.productId,
        })
      }
    }

    await db.delete(cartItems).where(eq(cartItems.id, cartItem.id))
    return { moved: true }
  })

export interface WishlistShareState {
  isPublic: boolean
  shareToken: string | null
}

export interface PublicWishlistView {
  ownerName: string
  name: string
  items: WishlistProductItem[]
}

const toggleShareSchema = z.object({
  isPublic: z.boolean(),
})

const shareTokenSchema = z.object({
  shareToken: z.string().min(6).max(64),
})

export const getWishlistShareStateFn = createServerFn({
  method: 'GET',
}).handler(async (): Promise<WishlistShareState> => {
  const userId = await getOptionalUserId()
  if (!userId) return { isPublic: false, shareToken: null }

  const db = getDb()
  const [wishlist] = await db
    .select()
    .from(wishlists)
    .where(eq(wishlists.userId, userId))
    .limit(1)

  return {
    isPublic: wishlist?.isPublic ?? false,
    shareToken: wishlist?.shareToken ?? null,
  }
})

export const toggleWishlistSharingFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => toggleShareSchema.parse(raw))
  .handler(async ({ data }): Promise<WishlistShareState> => {
    const userId = await requireUserId()
    const db = getDb()

    const [existing] = await db
      .select()
      .from(wishlists)
      .where(eq(wishlists.userId, userId))
      .limit(1)

    const token =
      existing?.shareToken ?? crypto.randomBytes(12).toString('base64url')

    if (existing) {
      await db
        .update(wishlists)
        .set({ isPublic: data.isPublic, shareToken: token })
        .where(eq(wishlists.id, existing.id))
    } else {
      await db.insert(wishlists).values({
        userId,
        isPublic: data.isPublic,
        shareToken: token,
      })
    }

    return { isPublic: data.isPublic, shareToken: token }
  })

export const getPublicWishlistFn = createServerFn({ method: 'GET' })
  .validator((raw: unknown) => shareTokenSchema.parse(raw))
  .handler(async ({ data }): Promise<PublicWishlistView | null> => {
    const db = getDb()
    const [row] = await db
      .select({
        wishlist: wishlists,
        ownerName: users.name,
      })
      .from(wishlists)
      .innerJoin(users, eq(users.id, wishlists.userId))
      .where(
        and(
          eq(wishlists.shareToken, data.shareToken),
          eq(wishlists.isPublic, true),
        ),
      )
      .limit(1)

    if (!row) return null

    const itemRows = await db
      .select({
        item: wishlistItems,
        product: products,
      })
      .from(wishlistItems)
      .innerJoin(products, eq(products.id, wishlistItems.productId))
      .where(eq(wishlistItems.wishlistId, row.wishlist.id))
      .orderBy(desc(wishlistItems.addedAt))

    const productIds = itemRows.map((r) => r.product.id)
    const images =
      productIds.length > 0
        ? await db
            .select()
            .from(productImages)
            .where(inArray(productImages.productId, productIds))
            .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder))
        : []

    const imageMap = new Map<string, string>()
    for (const img of images) {
      if (!imageMap.has(img.productId)) {
        imageMap.set(img.productId, img.url)
      }
    }

    return {
      ownerName: row.ownerName,
      name: row.wishlist.name,
      items: itemRows.map(({ item, product }) => ({
        wishlistItemId: item.id,
        productId: product.id,
        title: product.title,
        slug: product.slug,
        basePriceCents: product.basePriceCents,
        compareAtPriceCents: product.compareAtPriceCents,
        currency: product.currency,
        imageUrl: imageMap.get(product.id) ?? null,
        addedAt: item.addedAt.toISOString(),
      })),
    }
  })
