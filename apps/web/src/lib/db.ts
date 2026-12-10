import { createDb } from '@nexcart/db'
import type { Database } from '@nexcart/db'
import { parseServerEnv } from '@nexcart/core/env'

let cachedDb: Database | null = null

export function getDb(): Database {
  if (cachedDb) return cachedDb

  const env = parseServerEnv(process.env)
  cachedDb = createDb(env.DATABASE_URL)
  return cachedDb
}
