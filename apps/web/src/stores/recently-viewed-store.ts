import { Store } from '@tanstack/react-store'

export interface RecentlyViewedItem {
  id: string
  slug: string
  title: string
  priceCents: number
  currency: string
  imageUrl: string | null
}

const STORAGE_KEY = 'nexcart-recently-viewed'
const MAX_ITEMS = 8

export const recentlyViewedStore = new Store<{ items: RecentlyViewedItem[] }>({
  items: [],
})

export function hydrateRecentlyViewed() {
  if (typeof window === 'undefined') return
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as RecentlyViewedItem[]
    if (Array.isArray(parsed)) {
      recentlyViewedStore.setState(() => ({
        items: parsed.slice(0, MAX_ITEMS),
      }))
    }
  } catch {
    // ignore invalid localStorage data
  }
}

export function recordRecentlyViewed(item: RecentlyViewedItem) {
  if (typeof window === 'undefined') return
  const current = recentlyViewedStore.state.items
  const next = [item, ...current.filter((x) => x.id !== item.id)].slice(
    0,
    MAX_ITEMS,
  )
  recentlyViewedStore.setState(() => ({ items: next }))
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // ignore storage quota errors
  }
}
