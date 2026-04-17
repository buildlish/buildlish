import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'group_roles',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class GroupRole extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    group_id: { type: 'uuid', required: true, reference: { table: 'groups', field: 'id', onDelete: 'CASCADE' } },
    role_id: { type: 'uuid', required: true, reference: { table: 'roles', field: 'id', onDelete: 'CASCADE' } },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['group_id'] },
    { columns: ['role_id'] },
    { columns: ['group_id', 'role_id'], unique: true },
  ]

  static relations = {
    group: { type: 'belongsTo', model: 'Group', foreignKey: 'group_id' },
    role: { type: 'belongsTo', model: 'Role', foreignKey: 'role_id' },
  }
}
