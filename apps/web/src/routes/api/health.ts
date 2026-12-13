import { createFileRoute } from '@tanstack/react-router'
import { sql } from '@nexcart/db'
import { getDb } from '../../lib/db'
import { pingRedis } from '../../lib/redis.server'

const startedAt = Date.now()

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: async () => {
        let dbStatus: 'up' | 'down' = 'down'
        try {
          const db = getDb()
          await db.execute(sql`SELECT 1`)
          dbStatus = 'up'
        } catch {
          dbStatus = 'down'
        }

        const redisStatus = await pingRedis()
        const isHealthy = dbStatus === 'up'

        return new Response(
          JSON.stringify({
            status: isHealthy
              ? redisStatus === 'down'
                ? 'degraded'
                : 'ok'
              : 'unhealthy',
            timestamp: new Date().toISOString(),
            uptimeSec: Math.round((Date.now() - startedAt) / 1000),
            checks: {
              database: dbStatus,
              redis: redisStatus,
            },
          }),
          {
            status: isHealthy ? 200 : 503,
            headers: {
              'content-type': 'application/json',
              'cache-control': 'no-store',
            },
          },
        )
      },
    },
  },
})
