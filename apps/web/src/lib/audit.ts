import { auditLogs } from '@nexcart/db/schema'
import { getDb } from './db'

export interface AuditLogInput {
  actorId?: string | null
  action: string
  entityType: string
  entityId?: string | null
  metadata?: Record<string, unknown>
  ipAddress?: string | null
}

export async function logAuditEvent(input: AuditLogInput): Promise<void> {
  try {
    const db = getDb()
    await db.insert(auditLogs).values({
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: input.metadata ?? {},
      ipAddress: input.ipAddress ?? null,
    })
  } catch (error) {
    console.error('[audit] Failed to persist audit log event:', error)
  }
}
