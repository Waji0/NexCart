import { RotateCcw, ShieldCheck, Truck, Zap } from 'lucide-react'
import { formatPrice } from '@nexcart/core/currency'
import type { ShippingMethodItem } from '../../checkout/types'

function addBusinessDays(start: Date, businessDays: number): Date {
  const result = new Date(start)
  let added = 0
  while (added < businessDays) {
    result.setDate(result.getDate() + 1)
    const day = result.getDay()
    if (day !== 0 && day !== 6) {
      added += 1
    }
  }
  return result
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

export function DeliveryEstimateCard({
  shippingMethods,
  priceCents,
  currency,
}: {
  shippingMethods: ShippingMethodItem[]
  priceCents: number
  currency: string
}) {
  const today = new Date()
  const standard =
    shippingMethods.find((m) => m.code.toLowerCase().includes('standard')) ??
    shippingMethods[0] ??
    null
  const express =
    shippingMethods.find((m) => m.code.toLowerCase().includes('express')) ??
    shippingMethods[1] ??
    null

  const stdMin = standard?.estimatedDaysMin ?? 3
  const stdMax = standard?.estimatedDaysMax ?? 5
  const stdStart = formatShortDate(addBusinessDays(today, stdMin))
  const stdEnd = formatShortDate(addBusinessDays(today, stdMax))
  const qualifiesFree =
    standard?.freeThresholdCents !== null &&
    standard?.freeThresholdCents !== undefined &&
    priceCents >= standard.freeThresholdCents

  const expMin = express?.estimatedDaysMin ?? 1
  const expMax = express?.estimatedDaysMax ?? 2
  const expStart = formatShortDate(addBusinessDays(today, expMin))
  const expEnd = formatShortDate(addBusinessDays(today, expMax))

  return (
    <div className="mt-6 space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/40">
      <div className="space-y-2 text-xs">
        <div className="flex items-start gap-2.5">
          <Truck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div>
            <p className="font-medium text-zinc-900 dark:text-zinc-100">
              {standard?.name ?? 'Standard Shipping'}: Arrives{' '}
              <span className="text-emerald-700 dark:text-emerald-400">
                {stdStart} – {stdEnd}
              </span>
            </p>
            <p className="text-zinc-500 dark:text-zinc-400">
              {qualifiesFree
                ? 'Qualifies for FREE Standard Shipping'
                : standard?.freeThresholdCents
                  ? `${formatPrice(standard.priceCents, currency)} · Free on orders over ${formatPrice(standard.freeThresholdCents, currency)}`
                  : 'Free on orders over $75'}
            </p>
          </div>
        </div>

        {express ? (
          <div className="flex items-start gap-2.5">
            <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <div>
              <p className="font-medium text-zinc-900 dark:text-zinc-100">
                {express.name}: Arrives{' '}
                <span>
                  {expStart} – {expEnd}
                </span>
              </p>
              <p className="text-zinc-500 dark:text-zinc-400">
                {formatPrice(express.priceCents, currency)} · Order within 4 hrs
                for priority dispatch
              </p>
            </div>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-3 gap-2 border-t border-zinc-200 pt-3 text-[11px] text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        <div className="flex items-center gap-1.5">
          <RotateCcw className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
          <span>30-Day Returns</span>
        </div>
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
          <span>SSL Secure</span>
        </div>
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
          <span>2-Yr Warranty</span>
        </div>
      </div>
    </div>
  )
}
