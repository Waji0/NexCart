import { describe, expect, it } from 'vitest'
import { isAdminRole, isStaffRole } from '../constants/roles'
import { parseServerEnv } from '../env'
import { formatPrice } from './currency'

describe('@nexcart/core utilities', () => {
  it('formats cents into USD currency strings', () => {
    expect(formatPrice(0)).toBe('$0.00')
    expect(formatPrice(1999)).toBe('$19.99')
    expect(formatPrice(125000, 'USD')).toBe('$1,250.00')
  })

  it('recognizes admin and staff RBAC roles', () => {
    expect(isAdminRole('admin')).toBe(true)
    expect(isAdminRole('support')).toBe(false)
    expect(isAdminRole('customer')).toBe(false)
    expect(isAdminRole(undefined)).toBe(false)
    expect(isStaffRole('admin')).toBe(true)
    expect(isStaffRole('support')).toBe(true)
    expect(isStaffRole('customer')).toBe(false)
  })

  it('validates server environment variables via Zod', () => {
    const parsed = parseServerEnv({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/nexcart',
    })
    expect(parsed.NODE_ENV).toBe('development')
    expect(parsed.APP_URL).toBe('http://localhost:3000')

    expect(() => parseServerEnv({})).toThrow('Invalid environment configuration')
  })
})
