import type { ProductBadge, ProductListItem } from '../catalog/types'

export type SearchSortOption =
  | 'relevance'
  | 'featured'
  | 'newest'
  | 'price_asc'
  | 'price_desc'
  | 'rating_desc'

export interface SearchQueryInput {
  q?: string
  category?: string
  brand?: string
  minPrice?: number
  maxPrice?: number
  minRating?: number
  badge?: ProductBadge
  inStockOnly?: boolean
  sort?: SearchSortOption
  page?: number
  pageSize?: number
}

export interface SearchFacetCount {
  value: string
  label: string
  count: number
}

export interface SearchResponse {
  query: string
  items: ProductListItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  facets: {
    categories: SearchFacetCount[]
    brands: SearchFacetCount[]
    badges: SearchFacetCount[]
    minAvailablePriceCents: number
    maxAvailablePriceCents: number
  }
}

export interface SearchSuggestionProduct {
  id: string
  title: string
  slug: string
  brand: string | null
  basePriceCents: number
  currency: string
  imageUrl: string | null
}

export interface SearchSuggestionsResponse {
  products: SearchSuggestionProduct[]
  categories: Array<{ name: string; slug: string }>
}
