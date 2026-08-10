import { BaseModel, Model } from '@buildlish/core'

@Model({ tableName: 'bookings_resource_groups', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class BookingsResourceGroup extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    groupKind: {
      type: 'enum', enumName: 'bookings_resource_group_kind_enum',
      enum: ['team', 'department', 'building', 'fleet', 'class', 'venue', 'pool'],
      default: 'team',
    },
    parentGroupId: { type: 'uuid', reference: { table: 'bookings_resource_groups', field: 'id', onDelete: 'SET NULL' } },
    color: { type: 'string', length: 20 },
    icon: { type: 'string', length: 60 },
    isActive: { type: 'boolean', default: true, required: true },
    sequence: { type: 'integer', default: 100 },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['parentGroupId'] },
    { columns: ['groupKind'] },
  ]
}
