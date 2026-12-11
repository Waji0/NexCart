import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { and, eq } from '@nexcart/db'
import {
  cartItems,
  carts,
  inventoryRecords,
  productVariants,
} from '@nexcart/db/schema'
import { getDb } from '../../lib/db'
import {
  emptyCartSummary,
  hydrateCartById,
  resolveCartId,
} from './cart-helpers.server'
import type { CartSummary } from './types'

const addToCartSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid(),
  quantity: z.number().int().min(1).max(99).optional().default(1),
})

const updateCartItemSchema = z.object({
  cartItemId: z.string().uuid(),
  quantity: z.number().int().min(0).max(99),
})

const removeCartItemSchema = z.object({
  cartItemId: z.string().uuid(),
})

export const getCartFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<CartSummary> => {
    try {
      const cartId = await resolveCartId(false)
      if (!cartId) return emptyCartSummary()
      return hydrateCartById(cartId)
    } catch {
      return emptyCartSummary()
    }
  },
)

export const addToCartFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => addToCartSchema.parse(raw))
  .handler(async ({ data }): Promise<CartSummary> => {
    const db = getDb()
    const [variantRow] = await db
      .select({
        variant: productVariants,
        inventory: inventoryRecords,
      })
      .from(productVariants)
      .leftJoin(
        inventoryRecords,
        eq(inventoryRecords.variantId, productVariants.id),
      )
      .where(
        and(
          eq(productVariants.id, data.variantId),
          eq(productVariants.productId, data.productId),
        ),
      )
      .limit(1)

    if (!variantRow) {
      throw new Error('Selected product option is no longer available.')
    }

    const available = variantRow.inventory?.quantityAvailable ?? 0
    const allowBackorder = variantRow.inventory?.allowBackorder ?? false

    const cartId = await resolveCartId(true)
    if (!cartId) {
      throw new Error('Unable to initialize shopping cart.')
    }

    const [existing] = await db
      .select()
      .from(cartItems)
      .where(
        and(
          eq(cartItems.cartId, cartId),
          eq(cartItems.variantId, data.variantId),
        ),
      )
      .limit(1)

    const nextQuantity = (existing?.quantity ?? 0) + data.quantity

    if (!allowBackorder && nextQuantity > available) {
      throw new Error(
        available <= 0
          ? 'This item is currently out of stock.'
          : `Only ${available} unit${available === 1 ? '' : 's'} available in stock.`,
      )
    }

    if (existing) {
      await db
        .update(cartItems)
        .set({
          quantity: nextQuantity,
          unitPriceCents: variantRow.variant.priceCents,
          updatedAt: new Date(),
        })
        .where(eq(cartItems.id, existing.id))
    } else {
      await db.insert(cartItems).values({
        cartId,
        productId: data.productId,
        variantId: data.variantId,
        quantity: nextQuantity,
        unitPriceCents: variantRow.variant.priceCents,
      })
    }

    await db
      .update(carts)
      .set({ updatedAt: new Date() })
      .where(eq(carts.id, cartId))

    return hydrateCartById(cartId)
  })

export const updateCartItemQtyFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => updateCartItemSchema.parse(raw))
  .handler(async ({ data }): Promise<CartSummary> => {
    const db = getDb()
    const cartId = await resolveCartId(false)
    if (!cartId) return emptyCartSummary()

    const [existing] = await db
      .select({
        item: cartItems,
        inventory: inventoryRecords,
      })
      .from(cartItems)
      .leftJoin(
        inventoryRecords,
        eq(inventoryRecords.variantId, cartItems.variantId),
      )
      .where(
        and(eq(cartItems.id, data.cartItemId), eq(cartItems.cartId, cartId)),
      )
      .limit(1)

    if (!existing) {
      return hydrateCartById(cartId)
    }

    if (data.quantity <= 0) {
      await db.delete(cartItems).where(eq(cartItems.id, existing.item.id))
      return hydrateCartById(cartId)
    }

    const available = existing.inventory?.quantityAvailable ?? 0
    const allowBackorder = existing.inventory?.allowBackorder ?? false

    if (!allowBackorder && data.quantity > available) {
      throw new Error(
        available <= 0
          ? 'This item is currently out of stock.'
          : `Only ${available} unit${available === 1 ? '' : 's'} available in stock.`,
      )
    }

    await db
      .update(cartItems)
      .set({ quantity: data.quantity, updatedAt: new Date() })
      .where(eq(cartItems.id, existing.item.id))

    return hydrateCartById(cartId)
  })

export const removeCartItemFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => removeCartItemSchema.parse(raw))
  .handler(async ({ data }): Promise<CartSummary> => {
    const db = getDb()
    const cartId = await resolveCartId(false)
    if (!cartId) return emptyCartSummary()

    await db
      .delete(cartItems)
      .where(
        and(eq(cartItems.id, data.cartItemId), eq(cartItems.cartId, cartId)),
      )

    return hydrateCartById(cartId)
  })

export const clearCartFn = createServerFn({ method: 'POST' }).handler(
  async (): Promise<CartSummary> => {
    const db = getDb()
    const cartId = await resolveCartId(false)
    if (!cartId) return emptyCartSummary()

    await db.delete(cartItems).where(eq(cartItems.cartId, cartId))
    return hydrateCartById(cartId)
  },
)
