import { useState } from 'react'
import { useHotkey } from '@tanstack/react-hotkeys'
import { CheckCircle2, Ruler, X } from 'lucide-react'
import { Badge, Button } from '@nexcart/ui'
import type { ProductVariantDetail } from '../types'

const USE_CASES = [
  { id: 'daily', label: 'Daily Commute & Travel' },
  { id: 'workspace', label: 'Desk / Studio Setup' },
  { id: 'active', label: 'Active / Fitness Use' },
  { id: 'gift', label: 'Buying as a Gift' },
] as const

export function FitAdvisorModal({
  isOpen,
  onClose,
  productTitle,
  variants,
  attributes,
  onSelectVariant,
}: {
  isOpen: boolean
  onClose: () => void
  productTitle: string
  variants: ProductVariantDetail[]
  attributes: Record<string, string>
  onSelectVariant: (variantId: string) => void
}) {
  const [useCase, setUseCase] = useState<string>('daily')

  useHotkey('Escape', onClose, { enabled: isOpen, ignoreInputs: false })

  if (!isOpen) return null

  const inStockVariants = variants.filter((v) => v.stockStatus !== 'out_of_stock')
  const recommendedVariant =
    (useCase === 'workspace'
      ? inStockVariants[inStockVariants.length - 1]
      : inStockVariants.find((v) => v.isDefault) ?? inStockVariants[0]) ??
    variants[0] ??
    null

  const specEntries = Object.entries(attributes).slice(0, 4)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fit and compatibility advisor"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <Badge variant="secondary" className="mb-2 gap-1">
              <Ruler className="h-3 w-3" />
              Fit &amp; Compatibility Helper
            </Badge>
            <h2 className="text-lg font-semibold tracking-tight">
              {productTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close advisor"
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              How do you plan to use this?
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {USE_CASES.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setUseCase(opt.id)}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                    useCase === opt.id
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                      : 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {recommendedVariant ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Recommended Option: {recommendedVariant.title}
              </p>
              <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
                Best match for your selected use case — currently{' '}
                {recommendedVariant.stockStatus === 'out_of_stock'
                  ? 'out of stock'
                  : 'in stock and ready to ship'}
                .
              </p>
              <Button
                type="button"
                size="sm"
                className="mt-3"
                onClick={() => {
                  onSelectVariant(recommendedVariant.id)
                  onClose()
                }}
              >
                Select {recommendedVariant.title}
              </Button>
            </div>
          ) : null}

          {specEntries.length > 0 ? (
            <div className="rounded-xl border border-zinc-200 p-3.5 text-xs dark:border-zinc-800">
              <p className="mb-2 font-semibold text-zinc-900 dark:text-zinc-100">
                Key Compatibility Specs
              </p>
              <dl className="grid grid-cols-2 gap-2">
                {specEntries.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-zinc-500">{k}</dt>
                    <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                      {v}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
