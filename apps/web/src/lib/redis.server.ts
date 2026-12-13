import Redis from 'ioredis'

let cachedClient: Redis | null = null
let connectionFailed = false

export function getRedisClient(): Redis | null {
  const url = process.env.REDIS_URL
  if (!url || connectionFailed) return null

  if (!cachedClient) {
    try {
      const client = new Redis(url, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 1500,
        enableOfflineQueue: false,
      })
      client.on('error', () => {
        // Silently degrade to in-memory fallback when Redis is unreachable
      })
      cachedClient = client
    } catch {
      connectionFailed = true
      return null
    }
  }

  return cachedClient
}

export async function pingRedis(): Promise<'up' | 'down' | 'unconfigured'> {
  if (!process.env.REDIS_URL) return 'unconfigured'
  const client = getRedisClient()
  if (!client) return 'down'

  try {
    if (client.status === 'wait') {
      await client.connect()
    }
    await client.ping()
    return 'up'
  } catch {
    return 'down'
  }
}

export async function getCachedJson<T>(key: string): Promise<T | null> {
  const client = getRedisClient()
  if (!client) return null

  try {
    if (client.status === 'wait') {
      await client.connect()
    }
    const raw = await client.get(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export async function setCachedJson(
  key: string,
  value: unknown,
  ttlSeconds: number,
): Promise<void> {
  const client = getRedisClient()
  if (!client) return

  try {
    if (client.status === 'wait') {
      await client.connect()
    }
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds)
  } catch {
    // Cache writes are best-effort
  }
}
