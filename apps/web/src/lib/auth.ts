import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import { accounts, sessions, users, verifications } from '@nexcart/db/schema'
import { getDb } from './db'

function createAuthInstance() {
  const db = getDb()
  const baseURL = process.env.APP_URL ?? 'http://localhost:3000'
  const trustedOrigins = process.env.AUTH_TRUSTED_ORIGINS
    ? process.env.AUTH_TRUSTED_ORIGINS.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    : [baseURL]

  return betterAuth({
    baseURL,
    secret: process.env.AUTH_SECRET,
    trustedOrigins,
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: {
        user: users,
        session: sessions,
        account: accounts,
        verification: verifications,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'customer',
          input: false,
        },
      },
    },
    plugins: [tanstackStartCookies()],
  })
}

let cachedAuth: ReturnType<typeof createAuthInstance> | null = null

export function getAuth() {
  if (!cachedAuth) {
    cachedAuth = createAuthInstance()
  }
  return cachedAuth
}

export type AuthInstance = ReturnType<typeof createAuthInstance>
