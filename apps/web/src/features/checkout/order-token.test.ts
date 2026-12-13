import { beforeAll, describe, expect, it } from 'vitest'
import {
  createOrderAccessToken,
  verifyOrderAccessToken,
} from './order-token.server'

describe('HMAC order access tokens', () => {
  beforeAll(() => {
    process.env.AUTH_SECRET = 'test-secret-key-with-at-least-32-characters'
  })

  it('creates and verifies valid order access tokens', () => {
    const token = createOrderAccessToken('NXC-261213-123456', 'order-uuid-1')
    expect(token.length).toBeGreaterThan(20)
    expect(
      verifyOrderAccessToken('NXC-261213-123456', 'order-uuid-1', token),
    ).toBe(true)
  })

  it('rejects tampered tokens or mismatched order numbers', () => {
    const token = createOrderAccessToken('NXC-261213-123456', 'order-uuid-1')
    expect(
      verifyOrderAccessToken('NXC-261213-999999', 'order-uuid-1', token),
    ).toBe(false)
    expect(
      verifyOrderAccessToken('NXC-261213-123456', 'order-uuid-1', `${token}x`),
    ).toBe(false)
    expect(
      verifyOrderAccessToken('NXC-261213-123456', 'order-uuid-1', ''),
    ).toBe(false)
  })
})
