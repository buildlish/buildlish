import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Quality Audit — process, internal, supplier, or third-party audit
 * against a standard (ISO 9001, HACCP, vendor SOW).
 *
 *   planned → scheduled → in_progress → reporting → closed
 *                                              ↘ cancelled
 *
 * Findings are stored in the `findings` jsonb (kept inline rather than
 * a separate table — audits typically have <50 findings and editing
 * them as a list is the natural UX). Each finding can spawn one or
 * more CAPAs.
 */
@Model({
  tableName: 'ops_quality_audits',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class QualityAudit extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // AUD/2026/0001
    title: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // Type + standard
    auditType: {
      type: 'enum',
      enumName: 'ops_quality_audit_type_enum',
      enum: ['internal', 'supplier', 'customer', 'third_party', 'regulatory', 'self', 'follow_up'],
      default: 'internal',
    },
    scope: { type: 'text' },                                                 // 'Riyadh plant — production area'
    standards: { type: 'jsonb' },                                            // ['ISO9001:2015', 'HACCP']

    // Parties
    auditedEntityType: {
      type: 'enum',
      enumName: 'ops_quality_audit_entity_type_enum',
      enum: ['department', 'process', 'vendor', 'site', 'product_line', 'system'],
      default: 'department',
    },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    vendorId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    siteId: { type: 'uuid' },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Team
    leadAuditorId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    auditorIds: { type: 'jsonb' },                                           // [userId, ...] for team audits
    auditeeContactName: { type: 'string', length: 200 },
    auditeeContactEmail: { type: 'string', length: 200 },

    // Schedule
    plannedStartAt: { type: 'datetime' },
    plannedEndAt: { type: 'datetime' },
    actualStartAt: { type: 'datetime' },
    actualEndAt: { type: 'datetime' },

    // Checklist (jsonb — items + responses captured inline)
    checklist: { type: 'jsonb' },                                            // [{ section, item, response, evidence, score }]

    // Findings (inline summary; severity counts drive overall score)
    findings: { type: 'jsonb' },                                             // [{ id, severity, observation, clause, capaId }]
    findingsCount: { type: 'integer', default: 0 },
    minorFindingsCount: { type: 'integer', default: 0 },
    majorFindingsCount: { type: 'integer', default: 0 },
    criticalFindingsCount: { type: 'integer', default: 0 },
    observationsCount: { type: 'integer', default: 0 },                      // non-conformance observations
    opportunitiesCount: { type: 'integer', default: 0 },                     // improvement opportunities

    // Overall outcome
    overallScore: { type: 'integer' },                                       // 0..100
    result: {
      type: 'enum',
      enumName: 'ops_quality_audit_result_enum',
      enum: ['pending', 'passed', 'passed_with_observations', 'conditional', 'failed'],
      default: 'pending',
    },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_quality_audit_state_enum',
      enum: ['planned', 'scheduled', 'in_progress', 'reporting', 'closed', 'cancelled'],
      default: 'planned',
      required: true,
    },

    // Report
    reportUrl: { type: 'string', length: 500 },
    executiveSummary: { type: 'text' },
    recommendations: { type: 'text' },

    // Follow-up
    followUpAuditId: { type: 'uuid', reference: { table: 'ops_quality_audits', field: 'id', onDelete: 'SET NULL' } },
    followUpRequired: { type: 'boolean', default: false },
    followUpDueDate: { type: 'date' },

    attachments: { type: 'jsonb' },
    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['auditType'] },
    { columns: ['vendorId'] },
    { columns: ['departmentId'] },
    { columns: ['state'] },
    { columns: ['plannedStartAt'] },
  ]

  static async actionSchedule(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state !== 'planned') continue
      await (this as any).update(id, { state: 'scheduled' })
      eventBus.emit('audit:scheduled', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} audit(s) scheduled`, type: 'info' as const }
  }

  static async actionStart(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'in_progress') continue
      await (this as any).update(id, { state: 'in_progress', actualStartAt: now })
      eventBus.emit('audit:started', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} audit(s) started`, type: 'info' as const }
  }

  static async actionClose(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'closed') continue
      await (this as any).update(id, { state: 'closed', actualEndAt: a.actualEndAt || now })
      eventBus.emit('audit:closed', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} audit(s) closed`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('audit:cancelled', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} audit(s) cancelled`, type: 'warning' as const }
  }
}
