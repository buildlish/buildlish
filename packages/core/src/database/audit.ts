import { tenantDb as db } from './tenantDb'
import { TenantContext } from './tenant'
import { logger } from '../logger'
import { ModelRegistry } from '../model/registry'
import { config as appConfig } from '../config'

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

// Fields to ignore in field-level diffs
const IGNORED_FIELDS = new Set([
  'id', 'created_at', 'updated_at', 'created_by', 'updated_by',
  'deleted_at', 'tenant_id',
])

class AuditLogger {
  private enabled: boolean = process.env.ENABLE_AUDIT_LOG === 'true'

  async log(entry: AuditEntry): Promise<void> {
    if (!this.enabled) return

    const userId = entry.userId || TenantContext.getUserId()
    const tenantId = entry.tenantId || TenantContext.getTenantId()

    // Try the enhanced AuditTrail model (field-level diffs)
    const AuditTrailModel = ModelRegistry.getAllModels().get('audit_trails')
    if (AuditTrailModel) {
      try {
        await this.logToAuditTrail(AuditTrailModel, entry, userId, tenantId)
        return
      } catch (err: any) {
        // Fall through to legacy logger
        logger.debug(`AuditTrail write failed, using legacy: ${err.message}`)
      }
    }

    // Legacy: write to raw audit_logs table
    await this.logLegacy(entry, userId, tenantId)
  }

  // Enhanced audit trail with field-level diffs
  private async logToAuditTrail(
    AuditTrailModel: any,
    entry: AuditEntry,
    userId?: string,
    tenantId?: string
  ): Promise<void> {
    const action = entry.action.toLowerCase() as 'create' | 'update' | 'delete' | 'workflow'
    let changes: any[] = []

    const schema = this.getSchema(entry.entityType)

    if (action === 'update' && entry.oldValue && entry.newValue) {
      // Compute field-level diff
      changes = this.computeDiff(entry.oldValue, entry.newValue, schema)
      if (changes.length === 0) return  // Nothing actually changed
    } else if (action === 'create' && entry.newValue) {
      // Log non-null fields for creates
      for (const [field, value] of Object.entries(entry.newValue)) {
        if (IGNORED_FIELDS.has(field) || value === null || value === undefined) continue
        changes.push({
          field,
          fieldLabel: schema?.[field]?.string || field,
          old: null,
          new: this.formatValue(value),
          type: schema?.[field]?.type,
        })
      }
    } else if (action === 'delete' && entry.oldValue) {
      // Log all fields for deletes
      for (const [field, value] of Object.entries(entry.oldValue)) {
        if (IGNORED_FIELDS.has(field) || value === null || value === undefined) continue
        changes.push({
          field,
          fieldLabel: schema?.[field]?.string || field,
          old: this.formatValue(value),
          new: null,
          type: schema?.[field]?.type,
        })
      }
    }

    // Extract display name
    const record = entry.newValue || entry.oldValue
    const recordName = record?.name || record?.title || record?.code || record?.email || entry.entityId

    // Resolve user name
    const userName = await this.resolveUserName(userId)

    await AuditTrailModel.create({
      model: entry.entityType,
      recordId: entry.entityId,
      recordName: String(recordName).slice(0, 300),
      action,
      changes,
      userId: userId || null,
      userName: userName || null,
      tenantId: tenantId || null,
      metadata: entry.metadata || null,
      timestamp: new Date().toISOString(),
    })
  }

  // Compute per-field old/new changes
  private computeDiff(oldRecord: any, newRecord: any, schema?: any): any[] {
    const changes: any[] = []

    for (const [field, newVal] of Object.entries(newRecord)) {
      if (IGNORED_FIELDS.has(field)) continue
      const oldVal = oldRecord[field]
      if (this.valuesEqual(oldVal, newVal)) continue

      changes.push({
        field,
        fieldLabel: schema?.[field]?.string || field,
        old: this.formatValue(oldVal),
        new: this.formatValue(newVal),
        type: schema?.[field]?.type,
      })
    }

    return changes
  }

  private valuesEqual(a: any, b: any): boolean {
    if (a === b) return true
    if (a == null && b == null) return true
    if (a == null || b == null) return false
    if (typeof a === 'object' || typeof b === 'object') {
      return JSON.stringify(a) === JSON.stringify(b)
    }
    return false
  }

  private formatValue(value: any): any {
    if (value === null || value === undefined) return null
    if (value instanceof Date) return value.toISOString()
    return value
  }

  private getSchema(model: string): Record<string, any> | null {
    try {
      const ModelClass = ModelRegistry.getAllModels().get(model)
      return ModelClass ? (ModelClass as any).schema : null
    } catch {
      return null
    }
  }

  private userNameCache = new Map<string, string>()

  private async resolveUserName(userId?: string): Promise<string | null> {
    if (!userId || userId === '00000000-0000-0000-0000-000000000000') return 'System'
    if (this.userNameCache.has(userId)) return this.userNameCache.get(userId)!

    try {
      const UserModel = ModelRegistry.getAllModels().get('users')
      if (!UserModel) return null
      const user = await UserModel.findById(userId) as any
      if (user) {
        const name = user.name || user.email || userId
        this.userNameCache.set(userId, name)
        return name
      }
    } catch {}
    return null
  }

  // Legacy raw SQL logger (backward compatibility)
  private async logLegacy(entry: AuditEntry, userId?: string, tenantId?: string): Promise<void> {
    try {
      const strategy = appConfig.getTenantStrategy()
      const columns = [
        'id', 'entity_type', 'entity_id', 'action',
        'old_value', 'new_value', 'metadata',
        'user_id', 'created_at',
      ]
      const values: any[] = [
        entry.entityType,
        entry.entityId,
        entry.action,
        entry.oldValue ? JSON.stringify(entry.oldValue) : null,
        entry.newValue ? JSON.stringify(entry.newValue) : null,
        entry.metadata ? JSON.stringify(entry.metadata) : null,
        userId,
        new Date(),
      ]

      if (strategy === 'row') {
        columns.splice(8, 0, 'tenant_id')  // insert before created_at
        values.splice(7, 0, tenantId)       // insert before new Date()
      }

      const placeholders = columns.map((_, i) => i === 0 ? 'gen_random_uuid()' : `$${i}`)
      const sql = `INSERT INTO audit_logs (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`

      await db.execute(sql, values)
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
    // Try AuditTrail model first
    const AuditTrailModel = ModelRegistry.getAllModels().get('audit_trails')
    if (AuditTrailModel) {
      try {
        return await AuditTrailModel.findAll({
          where: { model: entityType, recordId: entityId },
          orderBy: ['timestamp DESC'],
          limit,
        })
      } catch {}
    }

    const tenantId = TenantContext.getTenantId()
    const strategy = appConfig.getTenantStrategy()
    const params: any[] = [entityType, entityId]
    let where = 'entity_type = $1 AND entity_id = $2'

    if (strategy === 'row') {
      where += ` AND tenant_id = $3`
      params.push(tenantId)
    }

    params.push(limit)
    const sql = `
      SELECT * FROM audit_logs
      WHERE ${where}
      ORDER BY created_at DESC
      LIMIT $${params.length}
    `
    const results = await db.getMany(sql, params)
    return results.map((log: any) => ({
      ...log,
      oldValue: log.old_value ? JSON.parse(log.old_value) : null,
      newValue: log.new_value ? JSON.parse(log.new_value) : null,
      metadata: log.metadata ? JSON.parse(log.metadata) : null
    }))
  }

  async createAuditTable(): Promise<void> {
    try {
      const strategy = appConfig.getTenantStrategy()
      const tenantCol = strategy === 'row' ? 'tenant_id UUID,' : ''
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
          ${tenantCol}
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        )
      `)
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs (entity_type, entity_id)`)
      if (strategy === 'row') {
        await db.execute(`CREATE INDEX IF NOT EXISTS idx_audit_tenant ON audit_logs (tenant_id)`)
      }
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at)`)
    } catch (error: any) {
      if (!error.message.includes('already exists')) {
        logger.error('Failed to create audit_logs table', error)
      }
    }
  }
}

export const AuditLog = new AuditLogger()
