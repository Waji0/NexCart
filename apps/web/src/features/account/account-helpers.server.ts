import { getRequestHeaders } from '@tanstack/react-start/server'
import { getAuth } from '../../lib/auth'

export async function getOptionalUserId(): Promise<string | null> {
  try {
    const headers = getRequestHeaders()
    const session = await getAuth().api.getSession({ headers })
    return session?.user.id ?? null
  } catch {
    return null
  }
}

export async function requireUserId(): Promise<string> {
  const userId = await getOptionalUserId()
  if (!userId) {
    throw new Error('You must be signed in to perform this action.')
  }
  return userId
}
