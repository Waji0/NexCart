export type ProductBadge =
  | 'new'
  | 'sale'
  | 'featured'
  | 'limited_stock'
  | 'backorder'
  | 'preorder'

export type StockStatus = 'in_stock' | 'low_stock' | 'backorder' | 'out_of_stock'

export type CatalogSortOption = 'featured' | 'newest' | 'price_asc' | 'price_desc'

export interface CategorySummary {
  id: string
  name: string
  slug: string
  description: string | null
  imageUrl: string | null
  productCount: number
}

export interface ProductImageItem {
  id: string
  url: string
  altText: string | null
  isPrimary: boolean
}

export interface ProductVariantDetail {
  id: string
  sku: string
  title: string
  priceCents: number
  compareAtPriceCents: number | null
  options: Record<string, string>
  isDefault: boolean
  quantityAvailable: number
  lowStockThreshold: number
  allowBackorder: boolean
  stockStatus: StockStatus
}

export interface ProductVariantSwatch {
  id: string
  title: string
  colorHex: string | null
  priceCents: number
}

export interface ProductListItem {
  id: string
  title: string
  slug: string
  shortDescription: string | null
  brand: string | null
  badge: ProductBadge | null
  basePriceCents: number
  compareAtPriceCents: number | null
  currency: string
  isFeatured: boolean
  primaryImageUrl: string | null
  primaryImageAlt: string | null
  category: {
    id: string
    name: string
    slug: string
  } | null
  stockStatus: StockStatus
  totalStock: number
  averageRating: number | null
  reviewCount: number
  variantSwatches?: ProductVariantSwatch[]
}

export interface ProductDetail extends ProductListItem {
  descriptionMarkdown: string | null
  tags: string[]
  attributes: Record<string, string>
  seoTitle: string | null
  seoDescription: string | null
  images: ProductImageItem[]
  variants: ProductVariantDetail[]
  relatedProducts: ProductListItem[]
}

export interface CatalogQueryInput {
  categorySlug?: string
  sort?: CatalogSortOption
  inStockOnly?: boolean
  page?: number
  pageSize?: number
}

export interface CatalogPageResult {
  items: ProductListItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  activeCategory: CategorySummary | null
}
