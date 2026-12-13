import {
  createCollection,
  localStorageCollectionOptions,
} from '@tanstack/react-db'
import type { StorageApi } from '@tanstack/db'

export interface RecentlyViewedRecord {
  id: string
  slug: string
  title: string
  priceCents: number
  currency: string
  imageUrl: string | null
  viewedAt: number
}

const memoryFallback = new Map<string, string>()

const ssrSafeStorage: StorageApi = {
  getItem: (key) => {
    if (typeof window === 'undefined') return memoryFallback.get(key) ?? null
    return window.localStorage.getItem(key)
  },
  setItem: (key, value) => {
    if (typeof window === 'undefined') {
      memoryFallback.set(key, value)
      return
    }
    window.localStorage.setItem(key, value)
  },
  removeItem: (key) => {
    if (typeof window === 'undefined') {
      memoryFallback.delete(key)
      return
    }
    window.localStorage.removeItem(key)
  },
}

const MAX_RECENTLY_VIEWED = 10

export const recentlyViewedCollection = createCollection(
  localStorageCollectionOptions<RecentlyViewedRecord>({
    id: 'recently-viewed-products',
    storageKey: 'nexcart-recently-viewed-db',
    storage: ssrSafeStorage,
    getKey: (item) => item.id,
  }),
)

export function recordRecentlyViewedItem(
  item: Omit<RecentlyViewedRecord, 'viewedAt'>,
): void {
  if (typeof window === 'undefined') return

  const now = Date.now()
  const existing = recentlyViewedCollection.get(item.id)

  if (existing) {
    recentlyViewedCollection.update(item.id, (draft) => {
      draft.slug = item.slug
      draft.title = item.title
      draft.priceCents = item.priceCents
      draft.currency = item.currency
      draft.imageUrl = item.imageUrl
      draft.viewedAt = now
    })
  } else {
    recentlyViewedCollection.insert({
      ...item,
      viewedAt: now,
    })
  }

  // Trim oldest entries beyond MAX_RECENTLY_VIEWED
  const all = Array.from(recentlyViewedCollection.values()).sort(
    (a, b) => b.viewedAt - a.viewedAt,
  )
  for (const stale of all.slice(MAX_RECENTLY_VIEWED)) {
    recentlyViewedCollection.delete(stale.id)
  }
}
