import { queryOptions } from '@tanstack/react-query'
import {
  getCategoriesFn,
  getFeaturedProductsFn,
  getProductBySlugFn,
  getProductsFn,
} from './server'
import type { CatalogQueryInput } from './types'

export const categoriesQueryOptions = () =>
  queryOptions({
    queryKey: ['catalog', 'categories'] as const,
    queryFn: () => getCategoriesFn(),
    staleTime: 60_000,
  })

export const featuredProductsQueryOptions = () =>
  queryOptions({
    queryKey: ['catalog', 'featured'] as const,
    queryFn: () => getFeaturedProductsFn(),
    staleTime: 60_000,
  })

export const productsQueryOptions = (input: CatalogQueryInput = {}) =>
  queryOptions({
    queryKey: ['catalog', 'products', input] as const,
    queryFn: () => getProductsFn({ data: input }),
    staleTime: 30_000,
  })

export const productBySlugQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: ['catalog', 'product', slug] as const,
    queryFn: () => getProductBySlugFn({ data: { slug } }),
    staleTime: 30_000,
  })
