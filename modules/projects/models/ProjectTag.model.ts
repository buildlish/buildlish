import { BaseModel, Model } from '@buildlish/core'

/**
 * Project Tag — generic taxonomy applied to tasks, milestones, risks.
 * Stored as a separate model (rather than a JSONB array on the task) so
 * that the same tag can be searched, recolored, and renamed in one place.
 */
@Model({
  tableName: 'project_tags',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectTag extends BaseModel {
  static schema = {
    id:       { type: 'uuid',   primary: true, default: 'gen_random_uuid()' },
    code:     { type: 'string', required: true, length: 60, unique: true },
    name:     { type: 'string', required: true, length: 100 },
    color:    { type: 'color',  length: 20, default: '#64748b' },
    icon:     { type: 'string', length: 100 },
    description: { type: 'text' },
    projectId:{ type: 'uuid',   reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' },
                help: 'Project-scoped tag (null = global)' },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['projectId', 'sequence'] },
  ]
}
