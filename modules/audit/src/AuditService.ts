import { logger, ModelRegistry } from '@buildlish/core'
import { AuditTrail } from '../models/AuditTrail.model'

export interface FieldChange {
  field: string
  fieldLabel?: string
  old: any
  new: any
  type?: string
}

export interface AuditEntry {
  model: string
  recordId: string
  recordName?: string
  action: 'create' | 'update' | 'delete' | 'workflow'
  changes?: FieldChange[]
  userId?: string
  userName?: string
  tenantId?: string
  module?: string
  ipAddress?: string
  metadata?: Record<string, any>
}

// Fields to ignore in diffs (framework-managed)
const IGNORED_FIELDS = new Set([
  'id', 'created_at', 'updated_at', 'created_by', 'updated_by',
  'deleted_at', 'tenant_id',
])

/**
 * AuditService — field-level audit trail with diff computation.
 *
 * Replaces the old AuditLogger that dumped entire records.
 * Computes per-field old/new diffs for human-readable change history.
 */
export class AuditService {
  private static enabled = true
  private static userCache = new Map<string, string>()

  static setEnabled(enabled: boolean): void {
    this.enabled = enabled
  }

  /**
   * Log a create action — all non-null fields are "changes".
   */
  static async logCreate(entry: AuditEntry & { newValue?: any }): Promise<void> {
    if (!this.enabled) return

    const changes: FieldChange[] = []
    const schema = this.getSchema(entry.model)

    if (entry.newValue) {
      for (const [field, value] of Object.entries(entry.newValue)) {
        if (IGNORED_FIELDS.has(field)) continue
        if (value === null || value === undefined) continue
        changes.push({
          field,
          fieldLabel: schema?.[field]?.string || field,
          old: null,
          new: this.formatValue(value),
          type: schema?.[field]?.type,
        })
      }
    }

    await this.write({
      ...entry,
      action: 'create',
      changes: entry.changes || changes,
    })
  }

  /**
   * Log an update action — compute field-level diffs between old and new.
   */
  static async logUpdate(entry: AuditEntry & { oldValue?: any; newValue?: any }): Promise<void> {
    if (!this.enabled) return

    const changes = entry.changes || this.computeDiff(
      entry.oldValue,
      entry.newValue,
      entry.model
    )

    // Skip if nothing actually changed
    if (changes.length === 0) return

    await this.write({
      ...entry,
      action: 'update',
      changes,
    })
  }

  /**
   * Log a delete action — all fields of the deleted record.
   */
  static async logDelete(entry: AuditEntry & { oldValue?: any }): Promise<void> {
    if (!this.enabled) return

    const changes: FieldChange[] = []
    const schema = this.getSchema(entry.model)

    if (entry.oldValue) {
      for (const [field, value] of Object.entries(entry.oldValue)) {
        if (IGNORED_FIELDS.has(field)) continue
        if (value === null || value === undefined) continue
        changes.push({
          field,
          fieldLabel: schema?.[field]?.string || field,
          old: this.formatValue(value),
          new: null,
          type: schema?.[field]?.type,
        })
      }
    }

    await this.write({
      ...entry,
      action: 'delete',
      changes: entry.changes || changes,
    })
  }

  /**
   * Compute field-level diff between old and new record.
   */
  static computeDiff(oldRecord: any, newRecord: any, model?: string): FieldChange[] {
    if (!oldRecord || !newRecord) return []

    const schema = model ? this.getSchema(model) : null
    const changes: FieldChange[] = []

    // Compare all fields in the new record
    for (const [field, newVal] of Object.entries(newRecord)) {
      if (IGNORED_FIELDS.has(field)) continue

      const oldVal = oldRecord[field]

      // Skip if values are the same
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

  /**
   * Get audit history for a specific record.
   */
  static async getHistory(
    model: string,
    recordId: string,
    options: { limit?: number; offset?: number } = {}
  ): Promise<any[]> {
    return AuditTrail.findAll({
      where: { model, recordId },
      orderBy: ['timestamp DESC'],
      limit: options.limit || 50,
      offset: options.offset || 0,
    })
  }

  // Write audit entry to DB
  private static async write(entry: AuditEntry): Promise<void> {
    try {
      // Resolve user name if not provided
      const userName = entry.userName || await this.resolveUserName(entry.userId)

      // Extract record display name
      const recordName = entry.recordName || this.extractRecordName(entry)

      await AuditTrail.create({
        model: entry.model,
        recordId: entry.recordId,
        recordName,
        action: entry.action,
        changes: entry.changes || [],
        userId: entry.userId || null,
        userName: userName || null,
        tenantId: entry.tenantId || null,
        module: entry.module || null,
        ipAddress: entry.ipAddress || null,
        metadata: entry.metadata || null,
        timestamp: new Date().toISOString(),
      })
    } catch (err: any) {
      // Never let audit failures break the main operation
      logger.error(`AuditService write failed: ${err.message}`)
    }
  }

  // Resolve userId → display name (cached)
  private static async resolveUserName(userId?: string): Promise<string | null> {
    if (!userId || userId === '00000000-0000-0000-0000-000000000000') return 'System'

    // Check cache
    if (this.userCache.has(userId)) return this.userCache.get(userId)!

    try {
      const UserModel = ModelRegistry.getAllModels().get('users')
      if (!UserModel) return null

      const user = await UserModel.findById(userId) as any
      if (user) {
        const name = user.name || user.email || userId
        this.userCache.set(userId, name)
        return name
      }
    } catch {
      // User lookup failed — not critical
    }

    return null
  }

  // Extract a display name from the record for the audit entry
  private static extractRecordName(entry: AuditEntry & { oldValue?: any; newValue?: any }): string {
    const record = entry.newValue || entry.oldValue
    if (!record) return entry.recordId
    return record.name || record.title || record.code || record.email || entry.recordId
  }

  // Get schema for a model (for field labels and types)
  private static getSchema(model: string): Record<string, any> | null {
    try {
      const ModelClass = ModelRegistry.getAllModels().get(model)
      return ModelClass ? (ModelClass as any).schema : null
    } catch {
      return null
    }
  }

  // Compare two values for equality (handles objects/arrays)
  private static valuesEqual(a: any, b: any): boolean {
    if (a === b) return true
    if (a == null && b == null) return true
    if (a == null || b == null) return false

    // Compare dates
    if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()
    if (a instanceof Date || b instanceof Date) {
      const da = a instanceof Date ? a.toISOString() : String(a)
      const db = b instanceof Date ? b.toISOString() : String(b)
      return da === db
    }

    // Compare objects/arrays by JSON
    if (typeof a === 'object' || typeof b === 'object') {
      return JSON.stringify(a) === JSON.stringify(b)
    }

    return false
  }

  // Format a value for human-readable display
  private static formatValue(value: any): any {
    if (value === null || value === undefined) return null
    if (value instanceof Date) return value.toISOString()
    if (typeof value === 'object') return value  // JSON fields stay as objects
    return value
  }
}
