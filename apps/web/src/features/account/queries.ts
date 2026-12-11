import { queryOptions } from '@tanstack/react-query'
import { getAddressesFn, getMyOrdersFn } from './server'

export const ADDRESSES_QUERY_KEY = ['account', 'addresses'] as const
export const MY_ORDERS_QUERY_KEY = ['account', 'orders'] as const

export const addressesQueryOptions = () =>
  queryOptions({
    queryKey: ADDRESSES_QUERY_KEY,
    queryFn: () => getAddressesFn(),
    staleTime: 30_000,
  })

export const myOrdersQueryOptions = () =>
  queryOptions({
    queryKey: MY_ORDERS_QUERY_KEY,
    queryFn: () => getMyOrdersFn(),
    staleTime: 30_000,
  })
