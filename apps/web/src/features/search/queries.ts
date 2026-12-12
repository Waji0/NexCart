import { queryOptions } from '@tanstack/react-query'
import {
  getPopularSearchesFn,
  getSearchSuggestionsFn,
  searchProductsFn,
} from './server'
import type { SearchQueryInput } from './types'

export const searchProductsQueryOptions = (input: SearchQueryInput = {}) =>
  queryOptions({
    queryKey: ['search', 'products', input] as const,
    queryFn: () => searchProductsFn({ data: input }),
    staleTime: 15_000,
  })

export const searchSuggestionsQueryOptions = (q: string) =>
  queryOptions({
    queryKey: ['search', 'suggestions', q] as const,
    queryFn: () => getSearchSuggestionsFn({ data: { q } }),
    enabled: q.trim().length >= 2,
    staleTime: 30_000,
  })

export const popularSearchesQueryOptions = () =>
  queryOptions({
    queryKey: ['search', 'popular'] as const,
    queryFn: () => getPopularSearchesFn(),
    staleTime: 60_000,
  })
