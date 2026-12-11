import { Store } from '@tanstack/react-store'

export interface CartUiState {
  isDrawerOpen: boolean
  appliedCouponCode: string | null
}

export const cartStore = new Store<CartUiState>({
  isDrawerOpen: false,
  appliedCouponCode: null,
})

export function openCartDrawer() {
  cartStore.setState((prev) => ({ ...prev, isDrawerOpen: true }))
}

export function closeCartDrawer() {
  cartStore.setState((prev) => ({ ...prev, isDrawerOpen: false }))
}

export function toggleCartDrawer() {
  cartStore.setState((prev) => ({ ...prev, isDrawerOpen: !prev.isDrawerOpen }))
}

export function setAppliedCouponCode(code: string | null) {
  cartStore.setState((prev) => ({
    ...prev,
    appliedCouponCode: code ? code.trim().toUpperCase() : null,
  }))
}
