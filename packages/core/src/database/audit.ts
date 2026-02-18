import { db } from './connection'
import { TenantContext } from './tenant'
import { logger } from '../logger'

export interface AuditEntry {
  entityType: string
  entityId: string
  action: string
  oldValue?: any
  newValue?: any
  metadata?: Record<string, any>
  userId?: string
  tenantId?: string
  createdAt?: Date
}

class AuditLogger {
  private enabled: boolean = process.env.ENABLE_AUDIT_LOG === 'true'

  async log(entry: AuditEntry): Promise<void> {
    if (!this.enabled) return

    const auditEntry: AuditEntry = {
      ...entry,
      userId: entry.userId || TenantContext.getUserId(),
      tenantId: entry.tenantId || TenantContext.getTenantId(),
      createdAt: entry.createdAt || new Date()
    }

    try {
      const sql = `
        INSERT INTO audit_logs (
          id, entity_type, entity_id, action,
          old_value, new_value, metadata,
          user_id, tenant_id, created_at
        ) VALUES (
          gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9
        )
      `

      await db.execute(sql, [
        auditEntry.entityType,
        auditEntry.entityId,
        auditEntry.action,
        auditEntry.oldValue ? JSON.stringify(auditEntry.oldValue) : null,
        auditEntry.newValue ? JSON.stringify(auditEntry.newValue) : null,
        auditEntry.metadata ? JSON.stringify(auditEntry.metadata) : null,
        auditEntry.userId,
        auditEntry.tenantId,
        auditEntry.createdAt
      ])
    } catch (error) {
      logger.error('Failed to write audit log', error)
    }
  }

  async logChange(
    entityType: string,
    entityId: string,
    action: 'CREATE' | 'UPDATE' | 'DELETE',
    changes?: { old?: any; new?: any }
  ): Promise<void> {
    await this.log({
      entityType,
      entityId,
      action,
      oldValue: changes?.old,
      newValue: changes?.new
    })
  }

  async getAuditHistory(
    entityType: string,
    entityId: string,
    limit = 50
  ): Promise<any[]> {
    const tenantId = TenantContext.getTenantId()

    const sql = `
      SELECT * FROM audit_logs
      WHERE entity_type = $1 AND entity_id = $2 AND tenant_id = $3
      ORDER BY created_at DESC
      LIMIT $4
    `

    const results = await db.getMany(sql, [entityType, entityId, tenantId, limit])

    return results.map((log: any) => ({
      ...log,
      oldValue: log.old_value ? JSON.parse(log.old_value) : null,
      newValue: log.new_value ? JSON.parse(log.new_value) : null,
      metadata: log.metadata ? JSON.parse(log.metadata) : null
    }))
  }

  async createAuditTable(): Promise<void> {
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS audit_logs (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          entity_type VARCHAR(100) NOT NULL,
          entity_id VARCHAR(100) NOT NULL,
          action VARCHAR(50) NOT NULL,
          old_value JSONB,
          new_value JSONB,
          metadata JSONB,
          user_id UUID,
          tenant_id UUID NOT NULL,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        )
      `)
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs (entity_type, entity_id)`)
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_audit_tenant ON audit_logs (tenant_id)`)
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at)`)
    } catch (error: any) {
      if (!error.message.includes('already exists')) {
        logger.error('Failed to create audit_logs table', error)
      }
    }
  }
}

export const AuditLog = new AuditLogger()