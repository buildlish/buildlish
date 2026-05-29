import { BaseModel, Model, eventBus, ModelRegistry, logger } from '@buildlish/core'

/**
 * Document request — HR asking an employee to upload one or more
 * documents. Carries the checklist (which templates), the due date,
 * the reminder cadence, and the rollup of how many in the checklist
 * are still missing. Spawned automatically on lifecycle events
 * (hire, onboarding, offboarding) and exposed in employee self-service.
 */
@Model({
  tableName: 'hr_document_requests',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentRequest extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    relatedTable: { type: 'string', length: 100 },
    relatedId: { type: 'uuid' },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    requestedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    context: {
      type: 'enum',
      enumName: 'hr_doc_request_context_enum',
      enum: ['onboarding', 'offboarding', 'recruitment', 'mid_employment', 'compensation', 'performance', 'loan', 'expense', 'audit', 'other'],
      default: 'mid_employment',
    },
    purpose: { type: 'text' },

    templateIds: { type: 'jsonb' },
    requiredCount: { type: 'integer', default: 0 },
    uploadedCount: { type: 'integer', default: 0 },
    approvedCount: { type: 'integer', default: 0 },
    rejectedCount: { type: 'integer', default: 0 },

    dueDate: { type: 'date' },
    remindersSent: { type: 'integer', default: 0 },
    lastReminderAt: { type: 'datetime' },
    nextReminderAt: { type: 'datetime' },

    completedAt: { type: 'datetime' },
    cancelledAt: { type: 'datetime' },
    source: { type: 'string', length: 100 },

    state: {
      type: 'enum',
      enumName: 'hr_doc_request_state_enum',
      enum: ['draft', 'open', 'partially_received', 'received', 'overdue', 'completed', 'cancelled'],
      default: 'open',
      required: true,
    },
    privateNotes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'state'] },
    { columns: ['relatedTable', 'relatedId'] },
    { columns: ['context'] },
    { columns: ['dueDate'] },
  ]

  /**
   * Pick templates whose `appliesToContext` matches and instantiate a
   * single bundled DocumentRequest. Idempotent per (relatedTable,
   * relatedId, context) — running twice for the same hire does not
   * create duplicate requests.
   */
  static async spawnFromTemplate(opts: {
    relatedTable: string
    relatedId: string | null
    context: 'onboarding' | 'offboarding' | 'recruitment' | 'mid_employment' | 'compensation' | 'performance' | 'loan' | 'expense' | 'audit' | 'other'
    subjectName?: string
    source?: string
  }): Promise<any> {
    try {
      if (!opts.relatedId) return null
      const TemplateModel = ModelRegistry.getAllModels().get('hr_document_templates') as any
      const RequestModel = ModelRegistry.getAllModels().get('hr_document_requests') as any
      if (!TemplateModel || !RequestModel) return null

      const existing: any[] = await RequestModel.findAll({
        where: {
          relatedTable: opts.relatedTable,
          relatedId: opts.relatedId,
          context: opts.context,
          state: 'open',
        },
        limit: 1,
      })
      if (existing.length > 0) return existing[0]

      const templates: any[] = await TemplateModel.findAll({
        where: { appliesToContext: opts.context, isActive: true },
        limit: 100,
      })
      const checklist = templates.filter(t => ['upload_request', 'consent_form', 'policy_acknowledgement', 'nda'].includes(t.templateKind))
      if (checklist.length === 0) return null

      const code = `DOCREQ-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      const name = opts.subjectName
        ? `${opts.context} documents — ${opts.subjectName}`
        : `${opts.context} documents`

      const created = await RequestModel.create({
        code,
        name,
        relatedTable: opts.relatedTable,
        relatedId: opts.relatedId,
        employeeId: opts.relatedTable === 'hr_employees' ? opts.relatedId : null,
        context: opts.context,
        templateIds: checklist.map(t => t.id),
        requiredCount: checklist.length,
        uploadedCount: 0,
        source: opts.source,
        state: 'open',
      })

      eventBus.emit('doc_request:spawned', { ...created, templateCount: checklist.length, source: opts.source })
      return created
    } catch (e: any) {
      logger.warn(`[hrms.documents] spawnFromTemplate failed: ${e?.message}`)
      return null
    }
  }

  static async actionMarkCompleted(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'completed') continue
      await (this as any).update(id, { state: 'completed', completedAt: new Date() })
      eventBus.emit('doc_request:completed', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} request(s) completed`, type: 'success' as const }
  }

  static async actionRemind(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      await (this as any).update(id, { remindersSent: (r.remindersSent || 0) + 1, lastReminderAt: new Date() })
      eventBus.emit('doc_request:reminded', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} reminder(s) sent`, type: 'info' as const }
  }
}
