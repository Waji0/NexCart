export const USER_ROLES = ['customer', 'admin', 'support'] as const

export type UserRole = (typeof USER_ROLES)[number]

export function isAdminRole(role: string | null | undefined): boolean {
  return role === 'admin'
}

export function isStaffRole(role: string | null | undefined): boolean {
  return role === 'admin' || role === 'support'
}
