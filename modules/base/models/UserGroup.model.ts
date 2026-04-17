import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'user_groups',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class UserGroup extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    user_id: { type: 'uuid', required: true, reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },
    group_id: { type: 'uuid', required: true, reference: { table: 'groups', field: 'id', onDelete: 'CASCADE' } },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['user_id'] },
    { columns: ['group_id'] },
    { columns: ['user_id', 'group_id'], unique: true },
  ]

  static relations = {
    user: { type: 'belongsTo', model: 'User', foreignKey: 'user_id' },
    group: { type: 'belongsTo', model: 'Group', foreignKey: 'group_id' },
  }
}
