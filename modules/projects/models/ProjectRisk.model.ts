import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Project Risk — entry in the project risk register. PMI/PRINCE2 style:
 *   probability × impact = exposure, with mitigation plan and owner.
 */
@Model({
  tableName: 'project_risks',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectRisk extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    projectId: { type: 'uuid', required: true,
                 reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },

    name:        { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    category: {
      type: 'enum',
      enumName: 'project_risk_category_enum',
      enum: ['technical', 'schedule', 'budget', 'scope', 'resource', 'external', 'compliance', 'security', 'other'],
      default: 'other',
    },

    // ── Assessment ──
    probability: {
      type: 'enum',
      enumName: 'project_risk_probability_enum',
      enum: ['very_low', 'low', 'medium', 'high', 'very_high'],
      default: 'medium',
      required: true,
    },
    impact: {
      type: 'enum',
      enumName: 'project_risk_impact_enum',
      enum: ['very_low', 'low', 'medium', 'high', 'very_high'],
      default: 'medium',
      required: true,
    },
    exposureScore: { type: 'integer', default: 0,
                     help: 'Computed: 1-25 (1×1 to 5×5)' },

    // ── Response ──
    responseStrategy: {
      type: 'enum',
      enumName: 'project_risk_response_enum',
      enum: ['avoid', 'mitigate', 'transfer', 'accept', 'exploit', 'enhance', 'share'],
      default: 'mitigate',
    },
    mitigationPlan:   { type: 'text' },
    contingencyPlan:  { type: 'text' },

    // ── State ──
    state: {
      type: 'enum',
      enumName: 'project_risk_state_enum',
      enum: ['identified', 'assessed', 'mitigated', 'occurred', 'closed'],
      default: 'identified',
      required: true,
    },
    occurredAt: { type: 'datetime' },
    closedAt:   { type: 'datetime' },

    // ── Ownership ──
    ownerId:      { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    identifiedById:{ type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    identifiedAt:  { type: 'date' },
    nextReviewAt:  { type: 'date' },

    // ── Cost ──
    estimatedImpactAmount: { type: 'decimal', precision: 18, scale: 4 },
    actualImpactAmount:    { type: 'decimal', precision: 18, scale: 4 },
    currencyId:            { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    currencyCode:          { type: 'string', length: 3 },

    tags:    { type: 'jsonb' },
    notes:   { type: 'text' },
  }

  static indexes = [
    { columns: ['projectId', 'state'] },
    { columns: ['exposureScore'] },
    { columns: ['ownerId'] },
  ]

  static async actionMarkOccurred(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'occurred', occurredAt: new Date() })
      eventBus.emit('project:risk_occurred', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} risk(s) marked occurred`, type: 'warning' as const }
  }

  static async actionMitigate(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'mitigated' })
    return { effect: 'reload' as const, message: `${ids.length} risk(s) mitigated`, type: 'success' as const }
  }

  static async actionClose(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'closed', closedAt: new Date() })
    return { effect: 'reload' as const, message: `${ids.length} risk(s) closed`, type: 'info' as const }
  }
}
