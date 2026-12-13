import { getRequestHeader } from '@tanstack/react-start/server'
import { getRedisClient } from './redis.server'

interface RateLimitBucket {
  count: number
  resetAt: number
}

const MAX_IN_MEMORY_BUCKETS = 10_000
const buckets = new Map<string, RateLimitBucket>()

export interface RateLimitOptions {
  namespace: string
  limit: number
  windowMs: number
  identifier?: string
}

export interface RateLimitResult {
  remaining: number
  resetAt: number
}

export function getClientIdentifier(): string {
  try {
    const forwarded = getRequestHeader('x-forwarded-for')
    if (forwarded) {
      return forwarded.split(',')[0]?.trim() || 'unknown'
    }
    const realIp = getRequestHeader('x-real-ip')
    return realIp ?? 'local'
  } catch {
    return 'local'
  }
}

export function pruneExpiredBuckets(now = Date.now()): number {
  let removed = 0
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key)
      removed += 1
    }
  }
  if (buckets.size > MAX_IN_MEMORY_BUCKETS) {
    const overflow = buckets.size - MAX_IN_MEMORY_BUCKETS
    let deleted = 0
    for (const key of buckets.keys()) {
      buckets.delete(key)
      deleted += 1
      removed += 1
      if (deleted >= overflow) break
    }
  }
  return removed
}

export function resetRateLimitBuckets(): void {
  buckets.clear()
}

export function enforceRateLimit(options: RateLimitOptions): RateLimitResult {
  const now = Date.now()
  if (buckets.size > 500) {
    pruneExpiredBuckets(now)
  }

  const clientId = options.identifier ?? getClientIdentifier()
  const key = `${options.namespace}:${clientId}`
  const existing = buckets.get(key)

  if (!existing || existing.resetAt <= now) {
    const next: RateLimitBucket = {
      count: 1,
      resetAt: now + options.windowMs,
    }
    buckets.set(key, next)
    return { remaining: Math.max(0, options.limit - 1), resetAt: next.resetAt }
  }

  if (existing.count >= options.limit) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1000),
    )
    throw new Error(
      `Too many requests. Please wait ${retryAfterSec}s and try again.`,
    )
  }

  existing.count += 1
  return {
    remaining: Math.max(0, options.limit - existing.count),
    resetAt: existing.resetAt,
  }
}

export async function enforceRateLimitAsync(
  options: RateLimitOptions,
): Promise<RateLimitResult> {
  const redis = getRedisClient()
  if (!redis) {
    return enforceRateLimit(options)
  }

  const clientId = options.identifier ?? getClientIdentifier()
  const key = `rl:${options.namespace}:${clientId}`

  try {
    if (redis.status === 'wait') {
      await redis.connect()
    }
    const count = await redis.incr(key)
    let ttlMs = await redis.pttl(key)
    if (count === 1 || ttlMs < 0) {
      await redis.pexpire(key, options.windowMs)
      ttlMs = options.windowMs
    }

    const resetAt = Date.now() + Math.max(0, ttlMs)
    if (count > options.limit) {
      const retryAfterSec = Math.max(1, Math.ceil(ttlMs / 1000))
      throw new Error(
        `Too many requests. Please wait ${retryAfterSec}s and try again.`,
      )
    }

    return {
      remaining: Math.max(0, options.limit - count),
      resetAt,
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Too many requests.')) {
      throw err
    }
    return enforceRateLimit(options)
  }
}
