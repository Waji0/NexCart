import { queryOptions } from '@tanstack/react-query'
import {
  getAdminAnalyticsFn,
  getAdminAuditLogsFn,
  getAdminCouponsFn,
  getAdminCustomersFn,
  getAdminOrdersFn,
  getAdminProductsFn,
  getAdminReviewsFn,
} from './server'

export const adminAnalyticsQueryOptions = () =>
  queryOptions({
    queryKey: ['admin', 'analytics'] as const,
    queryFn: () => getAdminAnalyticsFn(),
    staleTime: 15_000,
  })

export const adminProductsQueryOptions = () =>
  queryOptions({
    queryKey: ['admin', 'products'] as const,
    queryFn: () => getAdminProductsFn(),
    staleTime: 15_000,
  })

export const adminOrdersQueryOptions = () =>
  queryOptions({
    queryKey: ['admin', 'orders'] as const,
    queryFn: () => getAdminOrdersFn(),
    staleTime: 15_000,
  })

export const adminCouponsQueryOptions = () =>
  queryOptions({
    queryKey: ['admin', 'coupons'] as const,
    queryFn: () => getAdminCouponsFn(),
    staleTime: 15_000,
  })

export const adminReviewsQueryOptions = () =>
  queryOptions({
    queryKey: ['admin', 'reviews'] as const,
    queryFn: () => getAdminReviewsFn(),
    staleTime: 15_000,
  })

export const adminCustomersQueryOptions = () =>
  queryOptions({
    queryKey: ['admin', 'customers'] as const,
    queryFn: () => getAdminCustomersFn(),
    staleTime: 30_000,
  })

export const adminAuditLogsQueryOptions = () =>
  queryOptions({
    queryKey: ['admin', 'audit-logs'] as const,
    queryFn: () => getAdminAuditLogsFn(),
    staleTime: 15_000,
  })
