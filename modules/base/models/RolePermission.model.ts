import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'role_permissions',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class RolePermission extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    role_id: { type: 'uuid', required: true, reference: { table: 'roles', field: 'id', onDelete: 'CASCADE' } },
    permission_id: { type: 'uuid', required: true, reference: { table: 'permissions', field: 'id', onDelete: 'CASCADE' } },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['role_id'] },
    { columns: ['permission_id'] },
    { columns: ['role_id', 'permission_id'], unique: true },
  ]

  static relations = {
    role: { type: 'belongsTo', model: 'Role', foreignKey: 'role_id' },
    permission: { type: 'belongsTo', model: 'Permission', foreignKey: 'permission_id' },
  }
}
