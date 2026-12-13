export interface ShippingMethodItem {
  id: string
  name: string
  code: string
  description: string | null
  priceCents: number
  freeThresholdCents: number | null
  estimatedDaysMin: number | null
  estimatedDaysMax: number | null
}

export interface CouponValidationResult {
  valid: boolean
  code: string
  type?: 'percentage' | 'fixed_amount' | 'free_shipping'
  discountCents: number
  freeShipping: boolean
  message: string
}

export interface CheckoutAddress {
  fullName: string
  line1: string
  line2?: string
  city: string
  state?: string
  postalCode: string
  country: string
  phone?: string
}

export interface CreateCheckoutResult {
  orderId: string
  orderNumber: string
  accessToken: string
  checkoutUrl: string | null
  mode: 'stripe' | 'test'
}

export interface OrderDetailView {
  id: string
  orderNumber: string
  status: string
  currency: string
  guestEmail: string | null
  subtotalCents: number
  discountCents: number
  shippingCents: number
  taxCents: number
  totalCents: number
  shippingAddress: Record<string, string> | null
  createdAt: string
  paymentStatus: string | null
  events: Array<{
    id: string
    status: string
    note: string | null
    createdAt: string
  }>
  shipment: {
    carrier: string | null
    trackingNumber: string | null
    trackingUrl: string | null
    shippedAt: string | null
    deliveredAt: string | null
  } | null
  items: Array<{
    id: string
    productTitle: string
    variantTitle: string | null
    sku: string | null
    quantity: number
    unitPriceCents: number
    totalPriceCents: number
  }>
}
