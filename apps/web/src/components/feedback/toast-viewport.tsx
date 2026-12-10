import { useStore } from '@tanstack/react-store'
import { X } from 'lucide-react'
import { cn } from '@nexcart/ui'
import { dismissToast, uiStore } from '../../stores/ui-store'

export function ToastViewport() {
  const toasts = useStore(uiStore, (state) => state.toasts)

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={cn(
            'flex items-start justify-between gap-3 rounded-xl border p-4 shadow-lg backdrop-blur',
            toast.variant === 'destructive'
              ? 'border-red-200 bg-red-50/95 text-red-900 dark:border-red-900 dark:bg-red-950/95 dark:text-red-100'
              : toast.variant === 'success'
                ? 'border-emerald-200 bg-emerald-50/95 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/95 dark:text-emerald-100'
                : 'border-zinc-200 bg-white/95 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-100',
          )}
        >
          <div className="space-y-1">
            <p className="text-sm font-medium">{toast.title}</p>
            {toast.description ? (
              <p className="text-xs opacity-85">{toast.description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="rounded-md p-1 opacity-70 transition-opacity hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
