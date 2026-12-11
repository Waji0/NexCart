import crypto from 'node:crypto'
import {
  getCookie,
  getRequestHeaders,
  setCookie,
} from '@tanstack/react-start/server'
import { and, asc, desc, eq, inArray } from '@nexcart/db'
import {
  cartItems,
  carts,
  inventoryRecords,
  productImages,
  products,
  productVariants,
} from '@nexcart/db/schema'
import { getAuth } from '../../lib/auth'
import { getDb } from '../../lib/db'
import type { CartItemDetail, CartSummary } from './types'

export const CART_COOKIE_NAME = 'nexcart_cart_token'
export const FREE_SHIPPING_THRESHOLD_CENTS = 7500
export const ESTIMATED_TAX_RATE = 0.08

export function emptyCartSummary(): CartSummary {
  return {
    cartId: null,
    items: [],
    itemCount: 0,
    subtotalCents: 0,
    estimatedTaxCents: 0,
    freeShippingThresholdCents: FREE_SHIPPING_THRESHOLD_CENTS,
    remainingForFreeShippingCents: FREE_SHIPPING_THRESHOLD_CENTS,
    currency: 'USD',
  }
}

async function getCurrentUserId(): Promise<string | null> {
  try {
    const headers = getRequestHeaders()
    const auth = getAuth()
    const session = await auth.api.getSession({ headers })
    return session?.user.id ?? null
  } catch {
    return null
  }
}

export async function resolveCartId(
  createIfMissing: boolean,
): Promise<string | null> {
  const db = getDb()
  const userId = await getCurrentUserId()
  let anonToken = getCookie(CART_COOKIE_NAME)

  const [userCart] = userId
    ? await db
        .select()
        .from(carts)
        .where(eq(carts.userId, userId))
        .orderBy(desc(carts.updatedAt))
        .limit(1)
    : []

  const [anonCart] = anonToken
    ? await db
        .select()
        .from(carts)
        .where(eq(carts.anonymousToken, anonToken))
        .limit(1)
    : []

  if (userId) {
    if (userCart && anonCart && userCart.id !== anonCart.id) {
      const anonItems = await db
        .select()
        .from(cartItems)
        .where(eq(cartItems.cartId, anonCart.id))

      for (const anonItem of anonItems) {
        const [existing] = await db
          .select()
          .from(cartItems)
          .where(
            and(
              eq(cartItems.cartId, userCart.id),
              eq(cartItems.variantId, anonItem.variantId),
            ),
          )
          .limit(1)

        if (existing) {
          await db
            .update(cartItems)
            .set({
              quantity: existing.quantity + anonItem.quantity,
              updatedAt: new Date(),
            })
            .where(eq(cartItems.id, existing.id))
        } else {
          await db.insert(cartItems).values({
            cartId: userCart.id,
            productId: anonItem.productId,
            variantId: anonItem.variantId,
            quantity: anonItem.quantity,
            unitPriceCents: anonItem.unitPriceCents,
          })
        }
      }

      await db.delete(carts).where(eq(carts.id, anonCart.id))
      return userCart.id
    }

    if (userCart) return userCart.id

    if (anonCart) {
      await db
        .update(carts)
        .set({ userId, anonymousToken: null, updatedAt: new Date() })
        .where(eq(carts.id, anonCart.id))
      return anonCart.id
    }

    if (!createIfMissing) return null

    const [created] = await db
      .insert(carts)
      .values({ userId, currency: 'USD' })
      .returning()

    return created?.id ?? null
  }

  if (anonCart) return anonCart.id
  if (!createIfMissing) return null

  if (!anonToken) {
    anonToken = crypto.randomUUID()
    setCookie(CART_COOKIE_NAME, anonToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
      secure: process.env.NODE_ENV === 'production',
    })
  }

  const [created] = await db
    .insert(carts)
    .values({ anonymousToken: anonToken, currency: 'USD' })
    .returning()

  return created?.id ?? null
}

export async function hydrateCartById(cartId: string): Promise<CartSummary> {
  const db = getDb()

  const rows = await db
    .select({
      item: cartItems,
      product: products,
      variant: productVariants,
      inventory: inventoryRecords,
    })
    .from(cartItems)
    .innerJoin(products, eq(products.id, cartItems.productId))
    .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
    .leftJoin(
      inventoryRecords,
      eq(inventoryRecords.variantId, productVariants.id),
    )
    .where(eq(cartItems.cartId, cartId))
    .orderBy(asc(cartItems.createdAt))

  if (rows.length === 0) {
    return { ...emptyCartSummary(), cartId }
  }

  const productIds = Array.from(new Set(rows.map((r) => r.product.id)))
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

  const items: CartItemDetail[] = rows.map(
    ({ item, product, variant, inventory }) => {
      const unitPriceCents = variant.priceCents
      return {
        id: item.id,
        productId: product.id,
        variantId: variant.id,
        productTitle: product.title,
        productSlug: product.slug,
        variantTitle: variant.title,
        sku: variant.sku,
        imageUrl: imageMap.get(product.id) ?? null,
        quantity: item.quantity,
        unitPriceCents,
        lineTotalCents: unitPriceCents * item.quantity,
        quantityAvailable: inventory?.quantityAvailable ?? 0,
        allowBackorder: inventory?.allowBackorder ?? false,
      }
    },
  )

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0)
  const subtotalCents = items.reduce((sum, i) => sum + i.lineTotalCents, 0)
  const estimatedTaxCents = Math.round(subtotalCents * ESTIMATED_TAX_RATE)
  const remainingForFreeShippingCents = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD_CENTS - subtotalCents,
  )

  return {
    cartId,
    items,
    itemCount,
    subtotalCents,
    estimatedTaxCents,
    freeShippingThresholdCents: FREE_SHIPPING_THRESHOLD_CENTS,
    remainingForFreeShippingCents,
    currency: 'USD',
  }
}
