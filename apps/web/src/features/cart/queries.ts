import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { openCartDrawer } from '../../stores/cart-store'
import { addToast } from '../../stores/ui-store'
import {
  addToCartFn,
  getCartFn,
  getCartUpsellsFn,
  removeCartItemFn,
  updateCartItemQtyFn,
} from './server'
import type {
  AddToCartInput,
  CartSummary,
  UpdateCartItemInput,
} from './types'

export const CART_QUERY_KEY = ['cart'] as const
export const CART_UPSELLS_QUERY_KEY = ['cart', 'upsells'] as const

export const cartQueryOptions = () =>
  queryOptions({
    queryKey: CART_QUERY_KEY,
    queryFn: () => getCartFn(),
    staleTime: 15_000,
  })

export const cartUpsellsQueryOptions = () =>
  queryOptions({
    queryKey: CART_UPSELLS_QUERY_KEY,
    queryFn: () => getCartUpsellsFn(),
    staleTime: 30_000,
  })

function recalculateSummary(
  prev: CartSummary,
  items: CartSummary['items'],
): CartSummary {
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0)
  const subtotalCents = items.reduce((sum, i) => sum + i.lineTotalCents, 0)
  const estimatedTaxCents = Math.round(subtotalCents * 0.08)
  const remainingForFreeShippingCents = Math.max(
    0,
    prev.freeShippingThresholdCents - subtotalCents,
  )

  return {
    ...prev,
    items,
    itemCount,
    subtotalCents,
    estimatedTaxCents,
    remainingForFreeShippingCents,
  }
}

export function useAddToCartMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: AddToCartInput) => addToCartFn({ data: input }),
    onSuccess: (nextCart) => {
      queryClient.setQueryData(CART_QUERY_KEY, nextCart)
      void queryClient.invalidateQueries({ queryKey: CART_UPSELLS_QUERY_KEY })
      openCartDrawer()
      addToast({
        title: 'Added to cart',
        description: `You now have ${nextCart.itemCount} item${nextCart.itemCount === 1 ? '' : 's'} in your cart.`,
        variant: 'success',
      })
    },
    onError: (error) => {
      addToast({
        title: 'Could not add item',
        description:
          error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      })
    },
  })
}

export function useUpdateCartItemMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: UpdateCartItemInput) =>
      updateCartItemQtyFn({ data: input }),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: CART_QUERY_KEY })
      const previous = queryClient.getQueryData<CartSummary>(CART_QUERY_KEY)

      if (previous) {
        const nextItems =
          input.quantity <= 0
            ? previous.items.filter((i) => i.id !== input.cartItemId)
            : previous.items.map((i) =>
                i.id === input.cartItemId
                  ? {
                      ...i,
                      quantity: input.quantity,
                      lineTotalCents: i.unitPriceCents * input.quantity,
                    }
                  : i,
              )

        queryClient.setQueryData(
          CART_QUERY_KEY,
          recalculateSummary(previous, nextItems),
        )
      }

      return { previous }
    },
    onError: (error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(CART_QUERY_KEY, context.previous)
      }
      addToast({
        title: 'Stock limit reached',
        description:
          error instanceof Error
            ? error.message
            : 'Unable to update quantity.',
        variant: 'destructive',
      })
    },
    onSuccess: (nextCart) => {
      queryClient.setQueryData(CART_QUERY_KEY, nextCart)
    },
  })
}

export function useRemoveCartItemMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (cartItemId: string) =>
      removeCartItemFn({ data: { cartItemId } }),
    onMutate: async (cartItemId) => {
      await queryClient.cancelQueries({ queryKey: CART_QUERY_KEY })
      const previous = queryClient.getQueryData<CartSummary>(CART_QUERY_KEY)

      if (previous) {
        const nextItems = previous.items.filter((i) => i.id !== cartItemId)
        queryClient.setQueryData(
          CART_QUERY_KEY,
          recalculateSummary(previous, nextItems),
        )
      }

      return { previous }
    },
    onError: (error, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(CART_QUERY_KEY, context.previous)
      }
      addToast({
        title: 'Could not remove item',
        description:
          error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      })
    },
    onSuccess: (nextCart) => {
      queryClient.setQueryData(CART_QUERY_KEY, nextCart)
    },
  })
}
