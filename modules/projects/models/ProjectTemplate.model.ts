import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Project Template — pre-baked project blueprint.
 *
 *   "Web design engagement", "Software sprint", "Construction phase",
 *   "Marketing campaign", "ISO 27001 audit", "Mergers & acquisitions"
 *
 * Templates ship with milestones (ProjectTemplateMilestone) and task
 * trees (ProjectTemplateTask). Instantiating a template creates a real
 * Project + Milestones + Tasks with date offsets applied.
 */
@Model({
  tableName: 'project_templates',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectTemplate extends BaseModel {
  static schema = {
    id:          { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code:        { type: 'string', required: true, length: 60, unique: true },
    name:        { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // ── Industry / use-case ──
    industry: {
      type: 'enum',
      enumName: 'project_template_industry_enum',
      enum: ['software', 'design_agency', 'marketing', 'construction', 'consulting',
             'manufacturing', 'professional_services', 'event', 'research', 'compliance',
             'healthcare', 'education', 'legal', 'finance', 'real_estate', 'other'],
      default: 'other',
    },
    category: {
      type: 'enum',
      enumName: 'project_template_category_enum',
      enum: ['agile', 'waterfall', 'kanban', 'hybrid', 'phase_gate', 'lean', 'critical_chain'],
      default: 'agile',
    },

    icon:       { type: 'string', length: 100 },
    color:      { type: 'color',  length: 20 },
    coverImageUrl: { type: 'url', length: 1000 },

    // ── Defaults applied at instantiation ──
    defaultBillingType: {
      type: 'enum',
      enumName: 'project_billing_type_enum',
      enum: ['fixed_price', 'time_and_material', 'milestone', 'retainer', 'non_billable'],
      default: 'fixed_price',
    },
    defaultDurationDays: { type: 'integer', help: 'Expected total length in days' },
    defaultBudgetAmount: { type: 'decimal', precision: 18, scale: 4 },
    defaultStageId:      { type: 'uuid', reference: { table: 'project_stages', field: 'id', onDelete: 'SET NULL' } },

    // ── Pre-baked structure summary ──
    milestoneCount: { type: 'integer', default: 0,  readonly: true },
    taskCount:      { type: 'integer', default: 0,  readonly: true },
    usageCount:     { type: 'integer', default: 0,  readonly: true, help: 'How many projects spawned from this template' },

    // ── Visibility ──
    isPublic:    { type: 'boolean', default: false, help: 'Shown to all tenants in the gallery' },
    isFeatured:  { type: 'boolean', default: false },
    isActive:    { type: 'boolean', default: true },

    tags:     { type: 'jsonb' },
    sequence: { type: 'integer', default: 10 },

    // ── Schema ── for template properties exposed at instantiation time
    propertiesSchema: { type: 'jsonb',
                        help: 'JSON Schema of placeholders the user fills (client name, target date, etc.)' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['industry', 'sequence'] },
    { columns: ['isFeatured', 'isPublic'] },
  ]

  static async actionInstantiate(ids: string[]) {
    for (const id of ids) eventBus.emit('project:template_instantiate', { templateId: id })
    return { effect: 'reload' as const, message: `Instantiating ${ids.length} template(s)`, type: 'info' as const }
  }
}
