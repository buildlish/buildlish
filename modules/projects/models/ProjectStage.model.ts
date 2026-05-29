import { BaseModel, Model } from '@buildlish/core'

/**
 * Project Stage — kanban column for projects. Seeded with sensible defaults
 * (Idea → Discovery → Build → Launched → Closed) but each tenant / team
 * can customise.
 */
@Model({
  tableName: 'project_stages',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectStage extends BaseModel {
  static schema = {
    id:          { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name:        { type: 'string', required: true, length: 100 },
    code:        { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },
    color:       { type: 'string', length: 20 },
    icon:        { type: 'string', length: 100 },
    sequence:    { type: 'integer', default: 10 },
    isClosed:    { type: 'boolean', default: false,
                   help: 'True for terminal stages (won, lost, archived)' },
    isFold:      { type: 'boolean', default: false,
                   help: 'Collapse this column on the kanban by default' },
    isActive:    { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['sequence'] },
  ]
}
