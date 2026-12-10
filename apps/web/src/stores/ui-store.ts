import { Store } from '@tanstack/react-store'

export type ThemeMode = 'light' | 'dark' | 'system'

export interface ToastItem {
  id: string
  title: string
  description?: string
  variant: 'default' | 'success' | 'destructive'
}

export interface UiState {
  theme: ThemeMode
  mobileNavOpen: boolean
  toasts: ToastItem[]
}

export const uiStore = new Store<UiState>({
  theme: 'system',
  mobileNavOpen: false,
  toasts: [],
})

const THEME_STORAGE_KEY = 'nexcart-theme'

export function applyThemeToDocument(theme: ThemeMode) {
  if (typeof document === 'undefined') return
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark)
  document.documentElement.classList.toggle('dark', isDark)
}

export function initTheme() {
  if (typeof window === 'undefined') return
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY) as
    | ThemeMode
    | null
  const theme: ThemeMode =
    stored === 'light' || stored === 'dark' || stored === 'system'
      ? stored
      : 'system'
  uiStore.setState((prev) => ({ ...prev, theme }))
  applyThemeToDocument(theme)
}

export function setTheme(theme: ThemeMode) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  }
  uiStore.setState((prev) => ({ ...prev, theme }))
  applyThemeToDocument(theme)
}

export function toggleTheme() {
  const current = uiStore.state.theme
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  const currentlyDark =
    current === 'dark' || (current === 'system' && prefersDark)
  setTheme(currentlyDark ? 'light' : 'dark')
}

export function setMobileNavOpen(open: boolean) {
  uiStore.setState((prev) => ({ ...prev, mobileNavOpen: open }))
}

export function addToast(
  toast: Omit<ToastItem, 'id' | 'variant'> & {
    variant?: ToastItem['variant']
    durationMs?: number
  },
) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const item: ToastItem = {
    id,
    title: toast.title,
    description: toast.description,
    variant: toast.variant ?? 'default',
  }

  uiStore.setState((prev) => ({
    ...prev,
    toasts: [...prev.toasts, item],
  }))

  const duration = toast.durationMs ?? 4000
  if (typeof window !== 'undefined' && duration > 0) {
    window.setTimeout(() => {
      dismissToast(id)
    }, duration)
  }

  return id
}

export function dismissToast(id: string) {
  uiStore.setState((prev) => ({
    ...prev,
    toasts: prev.toasts.filter((t) => t.id !== id),
  }))
}
