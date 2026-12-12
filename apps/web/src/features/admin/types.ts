export interface AdminAnalyticsData {
  totalRevenueCents: number
  totalOrders: number
  activeProducts: number
  totalCustomers: number
  pendingReviews: number
  lowStockCount: number
  dailySeries: Array<{
    dateLabel: string
    revenueCents: number
    orders: number
  }>
  categoryBreakdown: Array<{
    name: string
    productCount: number
  }>
  lowStockItems: Array<{
    variantId: string
    productTitle: string
    variantTitle: string
    sku: string
    quantityAvailable: number
    lowStockThreshold: number
  }>
  recentOrders: Array<{
    id: string
    orderNumber: string
    email: string
    status: string
    totalCents: number
    currency: string
    createdAt: string
  }>
}

export interface AdminProductRow {
  id: string
  title: string
  slug: string
  categoryId: string | null
  categoryName: string | null
  brand: string | null
  status: 'draft' | 'active' | 'archived'
  badge:
    | 'new'
    | 'sale'
    | 'featured'
    | 'limited_stock'
    | 'backorder'
    | 'preorder'
    | null
  basePriceCents: number
  compareAtPriceCents: number | null
  shortDescription: string | null
  descriptionMarkdown: string | null
  primaryImageUrl: string | null
  defaultVariantId: string | null
  defaultSku: string | null
  totalStock: number
  updatedAt: string
}

export interface AdminOrderRow {
  id: string
  orderNumber: string
  customerEmail: string
  status:
    | 'pending'
    | 'paid'
    | 'processing'
    | 'shipped'
    | 'delivered'
    | 'cancelled'
    | 'refunded'
  totalCents: number
  currency: string
  itemCount: number
  trackingNumber: string | null
  createdAt: string
}

export interface AdminCouponRow {
  id: string
  code: string
  type: 'percentage' | 'fixed_amount' | 'free_shipping'
  value: number
  minOrderCents: number | null
  maxRedemptions: number | null
  redemptionCount: number
  isActive: boolean
  createdAt: string
}

export interface AdminReviewRow {
  id: string
  productTitle: string
  productSlug: string
  authorName: string
  authorEmail: string
  rating: number
  title: string | null
  body: string
  status: 'pending' | 'approved' | 'rejected'
  isVerifiedPurchase: boolean
  createdAt: string
}

export interface AdminCustomerRow {
  id: string
  name: string
  email: string
  role: 'customer' | 'admin' | 'support'
  orderCount: number
  totalSpentCents: number
  createdAt: string
}

export interface AdminAuditLogRow {
  id: string
  actorEmail: string | null
  action: string
  entityType: string
  entityId: string | null
  metadataJson: string | null
  createdAt: string
}
