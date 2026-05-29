import { BaseModel, Model } from '@buildlish/core'

/** Milestone blueprint inside a ProjectTemplate. */
@Model({
  tableName: 'project_template_milestones',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectTemplateMilestone extends BaseModel {
  static schema = {
    id:         { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    templateId: { type: 'uuid', required: true,
                  reference: { table: 'project_templates', field: 'id', onDelete: 'CASCADE' } },

    name:        { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    offsetDays:  { type: 'integer', default: 30, help: 'Days after project start' },
    isBillable:  { type: 'boolean', default: false },
    billablePercent: { type: 'decimal', precision: 5, scale: 2, help: 'For fixed-price contracts — what % of budget unlocks here' },
    sequence:    { type: 'integer', default: 10 },
    color:       { type: 'color', length: 20 },
    icon:        { type: 'string', length: 100 },
  }

  static indexes = [{ columns: ['templateId', 'sequence'] }]
}
