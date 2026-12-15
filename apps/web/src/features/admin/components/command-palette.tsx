import { useMemo, useState } from 'react'
import { useHotkey } from '@tanstack/react-hotkeys'
import { useStore } from '@tanstack/react-store'
import { useNavigate } from '@tanstack/react-router'
import {
  Activity,
  BarChart3,
  Box,
  Mail,
  MessageSquare,
  Moon,
  Search,
  Settings,
  ShoppingCart,
  Sparkles,
  Store,
  Tag,
  Users,
} from 'lucide-react'
import { Input } from '@nexcart/ui'
import {
  adminStore,
  setCommandPaletteOpen,
  toggleCommandPalette,
} from '../../../stores/admin-store'
import { toggleTheme } from '../../../stores/ui-store'

interface PaletteCommand {
  id: string
  label: string
  category: string
  icon: typeof BarChart3
  action: () => void
}

export function AdminCommandPalette() {
  const isOpen = useStore(adminStore, (state) => state.commandPaletteOpen)
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const commands = useMemo<PaletteCommand[]>(
    () => [
      {
        id: 'overview',
        label: 'Go to Analytics Overview',
        category: 'Admin',
        icon: BarChart3,
        action: () => void navigate({ to: '/admin' }),
      },
      {
        id: 'products',
        label: 'Manage Products & Inventory',
        category: 'Admin',
        icon: Box,
        action: () => void navigate({ to: '/admin/products' }),
      },
      {
        id: 'orders',
        label: 'Manage Orders & Fulfillments',
        category: 'Admin',
        icon: ShoppingCart,
        action: () => void navigate({ to: '/admin/orders' }),
      },
      {
        id: 'abandoned-carts',
        label: 'Recover Abandoned Carts',
        category: 'Admin',
        icon: Mail,
        action: () => void navigate({ to: '/admin/abandoned-carts' }),
      },
      {
        id: 'settings',
        label: 'Manage Feature Flags & Banners CMS',
        category: 'Admin',
        icon: Settings,
        action: () => void navigate({ to: '/admin/settings' }),
      },
      {
        id: 'coupons',
        label: 'Manage Coupons & Promotions',
        category: 'Admin',
        icon: Tag,
        action: () => void navigate({ to: '/admin/coupons' }),
      },
      {
        id: 'reviews',
        label: 'Moderate Customer Reviews',
        category: 'Admin',
        icon: MessageSquare,
        action: () => void navigate({ to: '/admin/reviews' }),
      },
      {
        id: 'customers',
        label: 'View Customers Directory',
        category: 'Admin',
        icon: Users,
        action: () => void navigate({ to: '/admin/customers' }),
      },
      {
        id: 'ai-studio',
        label: 'Open AI Studio & Insights',
        category: 'Admin',
        icon: Sparkles,
        action: () => void navigate({ to: '/admin/ai' }),
      },
      {
        id: 'audit',
        label: 'Inspect Audit Logs',
        category: 'Admin',
        icon: Activity,
        action: () => void navigate({ to: '/admin/audit-logs' }),
      },
      {
        id: 'storefront',
        label: 'Open Storefront Home',
        category: 'Navigation',
        icon: Store,
        action: () => void navigate({ to: '/' }),
      },
      {
        id: 'theme',
        label: 'Toggle Dark / Light Theme',
        category: 'Preferences',
        icon: Moon,
        action: () => toggleTheme(),
      },
    ],
    [navigate],
  )

  const filtered = useMemo(() => {
    const clean = query.trim().toLowerCase()
    if (!clean) return commands
    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(clean) ||
        cmd.category.toLowerCase().includes(clean),
    )
  }, [commands, query])

  const safeActiveIndex =
    filtered.length === 0 ? 0 : Math.min(activeIndex, filtered.length - 1)

  function runCommand(cmd: PaletteCommand) {
    setCommandPaletteOpen(false)
    setQuery('')
    setActiveIndex(0)
    cmd.action()
  }

  useHotkey(
    'Mod+K',
    (event) => {
      event.preventDefault()
      toggleCommandPalette()
    },
    { ignoreInputs: false },
  )

  useHotkey(
    'Escape',
    () => {
      setCommandPaletteOpen(false)
    },
    { enabled: isOpen, ignoreInputs: false },
  )

  useHotkey(
    'ArrowDown',
    (event) => {
      if (filtered.length === 0) return
      event.preventDefault()
      setActiveIndex((prev) => (prev + 1) % filtered.length)
    },
    { enabled: isOpen, ignoreInputs: false },
  )

  useHotkey(
    'ArrowUp',
    (event) => {
      if (filtered.length === 0) return
      event.preventDefault()
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length)
    },
    { enabled: isOpen, ignoreInputs: false },
  )

  useHotkey(
    'Enter',
    (event) => {
      const selected = filtered[safeActiveIndex]
      if (!selected) return
      event.preventDefault()
      runCommand(selected)
    },
    { enabled: isOpen, ignoreInputs: false },
  )

  if (!isOpen) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Admin command palette"
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-24"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={() => setCommandPaletteOpen(false)}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
        <div className="relative border-b border-zinc-200 p-3 dark:border-zinc-800">
          <Search className="pointer-events-none absolute top-1/2 left-6 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input
            autoFocus
            placeholder="Type a command or search admin pages..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIndex(0)
            }}
            className="border-0 pl-9 shadow-none focus-visible:ring-0"
          />
        </div>

        <ul className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-zinc-500">
              No matching commands.
            </li>
          ) : (
            filtered.map((cmd, idx) => {
              const Icon = cmd.icon
              const isActive = idx === safeActiveIndex
              return (
                <li key={cmd.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => runCommand(cmd)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                      isActive
                        ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'
                        : 'hover:bg-zinc-100 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 font-medium">
                      <Icon className="h-4 w-4 text-zinc-500" />
                      {cmd.label}
                    </span>
                    <span className="text-xs text-zinc-400">{cmd.category}</span>
                  </button>
                </li>
              )
            })
          )}
        </ul>
      </div>
    </div>
  )
}
