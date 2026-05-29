import { BaseModel, Model } from '@buildlish/core'

/**
 * Personal Stage — per-user kanban column.
 *
 * Project stages drive the team's shared kanban. *Personal* stages let
 * each user maintain their own private grouping ("Today", "This week",
 * "Waiting", "Later") that overlays on top of project stages without
 * affecting anyone else's board.
 */
@Model({
  tableName: 'project_personal_stages',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectPersonalStage extends BaseModel {
  static schema = {
    id:     { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    userId: { type: 'uuid', required: true,
              reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },

    name:     { type: 'string', required: true, length: 100 },
    color:    { type: 'color', length: 20, default: '#64748b' },
    icon:     { type: 'string', length: 100 },
    sequence: { type: 'integer', default: 10 },
    isFold:   { type: 'boolean', default: false,
                help: 'Collapsed by default — fold "Later" / "Done" columns' },
  }

  static indexes = [
    { columns: ['userId', 'sequence'] },
  ]
}
