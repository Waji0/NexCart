import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { isAdminRole } from '@nexcart/core/roles'
import type { UserRole } from '@nexcart/core/roles'
import { getAuth } from '../../lib/auth'

export interface SessionUser {
  id: string
  name: string
  email: string
  image?: string | null
  role: UserRole
}

export interface AuthSessionData {
  user: SessionUser
  session: {
    id: string
    expiresAt: string
  }
}

export const getSessionFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AuthSessionData | null> => {
    try {
      const headers = getRequestHeaders()
      const auth = getAuth()
      const result = await auth.api.getSession({ headers })

      if (!result) return null

      const rawRole = (result.user as { role?: string }).role
      const role: UserRole =
        rawRole === 'admin' || rawRole === 'support' ? rawRole : 'customer'

      return {
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
          image: result.user.image ?? null,
          role,
        },
        session: {
          id: result.session.id,
          expiresAt: new Date(result.session.expiresAt).toISOString(),
        },
      }
    } catch {
      return null
    }
  },
)

export const requireAuthFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AuthSessionData> => {
    const session = await getSessionFn()
    if (!session) {
      throw new Error('UNAUTHORIZED')
    }
    return session
  },
)

export const requireAdminFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AuthSessionData> => {
    const session = await getSessionFn()
    if (!session) {
      throw new Error('UNAUTHORIZED')
    }
    if (!isAdminRole(session.user.role)) {
      throw new Error('FORBIDDEN')
    }
    return session
  },
)
