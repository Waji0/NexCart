import { describe, expect, it } from 'vitest'
import {
  convertUsdCents,
  formatConvertedPrice,
} from './currency-store'

describe('multi-currency store conversion', () => {
  it('converts USD cents to EUR, GBP, and CAD deterministically', () => {
    expect(convertUsdCents(10000, 'USD')).toBe(10000)
    expect(convertUsdCents(10000, 'EUR')).toBe(9200)
    expect(convertUsdCents(10000, 'GBP')).toBe(7900)
    expect(convertUsdCents(10000, 'CAD')).toBe(13800)
  })

  it('formats converted prices with the target currency symbol', () => {
    expect(formatConvertedPrice(10000, 'USD', 'USD')).toBe('$100.00')
    expect(formatConvertedPrice(10000, 'USD', 'EUR')).toContain('92.00')
    expect(formatConvertedPrice(10000, 'USD', 'GBP')).toContain('79.00')
  })
})
