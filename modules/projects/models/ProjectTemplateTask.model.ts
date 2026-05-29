import { BaseModel, Model } from '@buildlish/core'

/**
 * Task blueprint inside a ProjectTemplate.
 *
 * Supports a tree (parentTemplateTaskId), milestone linkage, and offset
 * dates. On instantiation, the engine clones the tree into ProjectTask
 * rows with `startDate = project.startDate + offsetStartDays`.
 */
@Model({
  tableName: 'project_template_tasks',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectTemplateTask extends BaseModel {
  static schema = {
    id:         { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    templateId: { type: 'uuid', required: true,
                  reference: { table: 'project_templates', field: 'id', onDelete: 'CASCADE' } },
    parentTemplateTaskId: { type: 'uuid',
                            reference: { table: 'project_template_tasks', field: 'id', onDelete: 'CASCADE' } },
    templateMilestoneId:  { type: 'uuid',
                            reference: { table: 'project_template_milestones', field: 'id', onDelete: 'SET NULL' } },

    name:        { type: 'string', required: true, length: 250 },
    description: { type: 'text' },

    offsetStartDays:  { type: 'integer', default: 0 },
    offsetDueDays:    { type: 'integer', default: 7 },
    estimatedHours:   { type: 'decimal', precision: 8, scale: 2 },
    storyPoints:      { type: 'decimal', precision: 6, scale: 2 },

    priority: {
      type: 'enum',
      enumName: 'project_template_task_priority_enum',
      enum: ['low', 'normal', 'high', 'critical', 'urgent'],
      default: 'normal',
    },
    activityType: { type: 'string', length: 30 },
    assigneeRole: { type: 'string', length: 60, help: 'Placeholder role — e.g. "Lead designer", filled at instantiation' },

    sequence:    { type: 'integer', default: 10 },
    color:       { type: 'color',   length: 20 },
    tags:        { type: 'jsonb' },
    checklist:   { type: 'jsonb',
                   help: 'Inline acceptance criteria — array of {text, required, defaultDone}' },
  }

  static indexes = [
    { columns: ['templateId', 'sequence'] },
    { columns: ['parentTemplateTaskId'] },
    { columns: ['templateMilestoneId'] },
  ]
}
