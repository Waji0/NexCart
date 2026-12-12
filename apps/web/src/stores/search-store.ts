import { Store } from '@tanstack/react-store'

const STORAGE_KEY = 'nexcart-recent-searches'
const MAX_TERMS = 6

export const searchStore = new Store<{ recentTerms: string[] }>({
  recentTerms: [],
})

export function hydrateRecentSearches() {
  if (typeof window === 'undefined') return
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as string[]
    if (Array.isArray(parsed)) {
      searchStore.setState(() => ({ recentTerms: parsed.slice(0, MAX_TERMS) }))
    }
  } catch {
    // ignore malformed localStorage
  }
}

export function recordRecentSearch(term: string) {
  const clean = term.trim()
  if (!clean) return
  const current = searchStore.state.recentTerms
  const next = [
    clean,
    ...current.filter((t) => t.toLowerCase() !== clean.toLowerCase()),
  ].slice(0, MAX_TERMS)
  searchStore.setState(() => ({ recentTerms: next }))
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // ignore quota errors
    }
  }
}

export function clearRecentSearches() {
  searchStore.setState(() => ({ recentTerms: [] }))
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY)
  }
}
