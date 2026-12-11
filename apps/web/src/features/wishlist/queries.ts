import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { addToast } from '../../stores/ui-store'
import { CART_QUERY_KEY } from '../cart/queries'
import {
  getWishlistFn,
  moveCartItemToWishlistFn,
  toggleWishlistFn,
} from './server'

export const WISHLIST_QUERY_KEY = ['account', 'wishlist'] as const

export const wishlistQueryOptions = () =>
  queryOptions({
    queryKey: WISHLIST_QUERY_KEY,
    queryFn: () => getWishlistFn(),
    staleTime: 30_000,
  })

export function useToggleWishlistMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (productId: string) => toggleWishlistFn({ data: { productId } }),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: WISHLIST_QUERY_KEY })
      addToast({
        title: res.saved ? 'Saved to wishlist' : 'Removed from wishlist',
        variant: res.saved ? 'success' : 'default',
      })
    },
    onError: (err) => {
      addToast({
        title: 'Sign in required',
        description:
          err instanceof Error
            ? err.message
            : 'Please sign in to save items to your wishlist.',
        variant: 'destructive',
      })
    },
  })
}

export function useMoveToWishlistMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (cartItemId: string) =>
      moveCartItemToWishlistFn({ data: { cartItemId } }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: WISHLIST_QUERY_KEY }),
      ])
      addToast({
        title: 'Saved for later',
        description: 'Item moved from your cart to your wishlist.',
        variant: 'success',
      })
    },
    onError: (err) => {
      addToast({
        title: 'Unable to save for later',
        description:
          err instanceof Error
            ? err.message
            : 'Please sign in to save items for later.',
        variant: 'destructive',
      })
    },
  })
}
