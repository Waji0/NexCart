import { Store, useStore } from '@tanstack/react-store'
import { formatPrice } from '@nexcart/core/currency'

export const SUPPORTED_CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD'] as const
export type DisplayCurrency = (typeof SUPPORTED_CURRENCIES)[number]

const STORAGE_KEY = 'nexcart-display-currency'

export const CURRENCY_RATES_FROM_USD: Record<DisplayCurrency, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  CAD: 1.38,
}

export interface CurrencyState {
  currency: DisplayCurrency
}

export const currencyStore = new Store<CurrencyState>({
  currency: 'USD',
})

export function hydrateDisplayCurrency(): void {
  if (typeof window === 'undefined') return
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (
      saved &&
      (SUPPORTED_CURRENCIES as readonly string[]).includes(saved)
    ) {
      currencyStore.setState(() => ({ currency: saved as DisplayCurrency }))
    }
  } catch {
    // ignore storage errors
  }
}

export function setDisplayCurrency(currency: DisplayCurrency): void {
  currencyStore.setState(() => ({ currency }))
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, currency)
    } catch {
      // ignore storage errors
    }
  }
}

export function convertUsdCents(
  usdCents: number,
  targetCurrency: DisplayCurrency,
): number {
  const rate = CURRENCY_RATES_FROM_USD[targetCurrency]
  return Math.round(usdCents * rate)
}

export function formatConvertedPrice(
  baseCents: number,
  baseCurrency = 'USD',
  targetCurrency: DisplayCurrency = 'USD',
): string {
  if (baseCurrency.toUpperCase() !== 'USD' || targetCurrency === 'USD') {
    return formatPrice(baseCents, baseCurrency)
  }
  const convertedCents = convertUsdCents(baseCents, targetCurrency)
  return formatPrice(convertedCents, targetCurrency)
}

export function useDisplayPrice(): {
  currency: DisplayCurrency
  format: (baseCents: number, baseCurrency?: string) => string
} {
  const currency = useStore(currencyStore, (s) => s.currency)
  return {
    currency,
    format: (baseCents: number, baseCurrency = 'USD') =>
      formatConvertedPrice(baseCents, baseCurrency, currency),
  }
}
