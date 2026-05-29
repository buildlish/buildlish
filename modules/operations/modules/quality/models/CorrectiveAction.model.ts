import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Corrective / Preventive Action (CAPA) — the systemic fix for a
 * recurring quality issue. An NCR addresses the immediate problem;
 * a CAPA prevents the next one.
 *
 *   draft → approved → in_progress → effectiveness_check → verified → closed
 *                                                      ↘ ineffective → reopened
 *                                                      ↘ cancelled
 *
 * `actionType=corrective` fixes a known problem; `preventive` mitigates
 * an anticipated one (e.g. supplier audit found risk before defect).
 */
@Model({
  tableName: 'ops_corrective_actions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CorrectiveAction extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // CAPA/2026/0001
    title: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // Type
    actionType: {
      type: 'enum',
      enumName: 'ops_capa_action_type_enum',
      enum: ['corrective', 'preventive', 'improvement'],
      default: 'corrective',
    },
    priority: {
      type: 'enum',
      enumName: 'ops_capa_priority_enum',
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal',
    },

    // Sources (typically NCR; can come from audit, customer complaint, KPI trend)
    ncrId: { type: 'uuid', reference: { table: 'ops_non_conformance_reports', field: 'id', onDelete: 'SET NULL' } },
    auditId: { type: 'uuid', reference: { table: 'ops_quality_audits', field: 'id', onDelete: 'SET NULL' } },
    triggerSource: {
      type: 'enum',
      enumName: 'ops_capa_trigger_source_enum',
      enum: ['ncr', 'audit', 'customer_complaint', 'internal_review', 'kpi_trend', 'regulatory', 'risk_assessment', 'other'],
      default: 'ncr',
    },

    // Problem statement
    problemStatement: { type: 'text' },
    rootCause: { type: 'text' },                                             // copied from NCR or independent

    // The plan
    proposedAction: { type: 'text' },
    actionSteps: { type: 'jsonb' },                                          // [{ step, owner, dueDate, status }]

    // Ownership
    assignedToId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    sponsorId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    qualityManagerId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // Timeline
    targetDate: { type: 'date' },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    effectivenessCheckDate: { type: 'date' },                                // when to verify it worked
    effectivenessCheckedAt: { type: 'datetime' },
    verifiedAt: { type: 'datetime' },

    // Approval / lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_capa_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'in_progress', 'effectiveness_check', 'verified', 'ineffective', 'closed', 'cancelled', 'reopened'],
      default: 'draft',
      required: true,
    },
    approvedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },

    // Effectiveness
    effectivenessMethod: { type: 'string', length: 200 },                    // 'observe N cycles' | 'KPI trend' | 'next audit'
    effectivenessResult: { type: 'text' },
    isEffective: { type: 'boolean' },                                        // null = not yet checked

    // Cost
    estimatedCost: { type: 'decimal', precision: 18, scale: 4 },
    actualCost: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },

    // Risk score (for prioritisation)
    riskBeforeAction: { type: 'integer' },                                   // 1..25 (likelihood × severity)
    riskAfterAction: { type: 'integer' },

    attachments: { type: 'jsonb' },
    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['ncrId'] },
    { columns: ['auditId'] },
    { columns: ['state'] },
    { columns: ['priority'] },
    { columns: ['targetDate'] },
    { columns: ['assignedToId'] },
  ]

  static async actionApprove(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'approved') continue
      await (this as any).update(id, { state: 'approved', approvedAt: now })
      eventBus.emit('capa:approved', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} CAPA(s) approved`, type: 'success' as const }
  }

  static async actionStart(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'in_progress') continue
      await (this as any).update(id, { state: 'in_progress', startedAt: now })
      eventBus.emit('capa:started', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} CAPA(s) started`, type: 'info' as const }
  }

  static async actionMarkComplete(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c) continue
      await (this as any).update(id, { state: 'effectiveness_check', completedAt: now })
      eventBus.emit('capa:awaiting_effectiveness', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} CAPA(s) awaiting effectiveness check`, type: 'info' as const }
  }

  static async actionVerifyEffective(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c) continue
      await (this as any).update(id, { state: 'verified', isEffective: true, verifiedAt: now })
      eventBus.emit('capa:verified', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} CAPA(s) verified effective`, type: 'success' as const }
  }

  static async actionMarkIneffective(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c) continue
      await (this as any).update(id, { state: 'ineffective', isEffective: false })
      eventBus.emit('capa:ineffective', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} CAPA(s) marked ineffective`, type: 'warning' as const }
  }
}
