export interface CartItemDetail {
  id: string
  productId: string
  variantId: string
  productTitle: string
  productSlug: string
  variantTitle: string
  sku: string
  imageUrl: string | null
  quantity: number
  unitPriceCents: number
  lineTotalCents: number
  quantityAvailable: number
  allowBackorder: boolean
}

export interface CartSummary {
  cartId: string | null
  items: CartItemDetail[]
  itemCount: number
  subtotalCents: number
  estimatedTaxCents: number
  freeShippingThresholdCents: number
  remainingForFreeShippingCents: number
  currency: string
}

export interface AddToCartInput {
  productId: string
  variantId: string
  quantity?: number
}

export interface UpdateCartItemInput {
  cartItemId: string
  quantity: number
}

export interface CartUpsellItem {
  productId: string
  variantId: string
  slug: string
  title: string
  variantTitle: string
  priceCents: number
  currency: string
  imageUrl: string | null
}
