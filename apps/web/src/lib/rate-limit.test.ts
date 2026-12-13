import { beforeEach, describe, expect, it } from 'vitest'
import {
  enforceRateLimit,
  pruneExpiredBuckets,
  resetRateLimitBuckets,
} from './rate-limit.server'

describe('in-memory rate limiter', () => {
  beforeEach(() => {
    resetRateLimitBuckets()
  })

  it('allows requests up to the limit and blocks subsequent ones', () => {
    const opts = {
      namespace: 'unit-test',
      limit: 2,
      windowMs: 10_000,
      identifier: '127.0.0.1',
    }

    expect(enforceRateLimit(opts).remaining).toBe(1)
    expect(enforceRateLimit(opts).remaining).toBe(0)
    expect(() => enforceRateLimit(opts)).toThrow('Too many requests.')
  })

  it('prunes expired buckets to prevent unbounded memory growth', () => {
    enforceRateLimit({
      namespace: 'prune-test',
      limit: 5,
      windowMs: 100,
      identifier: '10.0.0.1',
    })

    const removed = pruneExpiredBuckets(Date.now() + 500)
    expect(removed).toBe(1)
  })
})
