import { getRequestHeader } from '@tanstack/react-start/server'

interface RateLimitBucket {
  count: number
  resetAt: number
}

const buckets = new Map<string, RateLimitBucket>()

export interface RateLimitOptions {
  namespace: string
  limit: number
  windowMs: number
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

export function enforceRateLimit(options: RateLimitOptions): {
  remaining: number
  resetAt: number
} {
  const now = Date.now()
  const key = `${options.namespace}:${getClientIdentifier()}`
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
