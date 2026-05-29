import { BaseModel, Model } from '@buildlish/core'

/**
 * WebFunnel — a multi-step conversion flow (GoHighLevel / ClickFunnels style).
 *
 * A funnel chains WebPages via WebFunnelStep records, tracks the goal (purchase,
 * lead, signup), and owns shared funnel context (cart, lead capture) that
 * survives navigation between steps.
 */
@Model({
  tableName: 'web_funnels',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebFunnel extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100 },
    description: { type: 'text' },

    funnelType: {
      type: 'enum',
      enumName: 'web_funnel_type_enum',
      enum: ['lead', 'sales', 'webinar', 'launch', 'membership', 'survey', 'custom'],
      default: 'lead'
    },

    // Goal event — usually a model action code (e.g. 'order.created')
    goal: { type: 'string', length: 200 },

    // Variant config for A/B testing — array of { stepId, weight, conditions }
    variants: { type: 'jsonb' },

    // Shared session schema — fields that persist across steps
    sessionSchema: { type: 'jsonb' },

    // Where to land users after completion
    completionRedirect: { type: 'string', length: 500 },

    projectId: {
      type: 'uuid',
      required: true,
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
    },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    status: {
      type: 'enum',
      enumName: 'web_funnel_status_enum',
      enum: ['draft', 'live', 'paused', 'archived'],
      default: 'draft'
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['projectId'] },
    { columns: ['status'] },
    { columns: ['projectId', 'code'], unique: true }
  ]
}
