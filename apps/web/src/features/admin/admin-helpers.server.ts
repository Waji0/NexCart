import { getRequestHeaders } from '@tanstack/react-start/server'
import { isAdminRole } from '@nexcart/core/roles'
import { getAuth } from '../../lib/auth'

export interface AdminActor {
  id: string
  email: string
  name: string
}

export async function requireAdminUser(): Promise<AdminActor> {
  const headers = getRequestHeaders()
  const session = await getAuth().api.getSession({ headers })

  if (!session) {
    throw new Error('UNAUTHORIZED: Please sign in.')
  }

  const role = (session.user as { role?: string }).role
  if (!isAdminRole(role)) {
    throw new Error('FORBIDDEN: Admin permissions are required.')
  }

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  }
}
