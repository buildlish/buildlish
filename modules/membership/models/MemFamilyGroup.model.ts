import { BaseModel, Model } from '@buildlish/core'

/**
 * MemFamilyGroup — bucket grouping multiple individual memberships
 * under one household / corporate account. The primary member is the
 * payer; secondary members get individual access cards but share
 * billing and shared benefit pools.
 */
@Model({ tableName: 'mem_family_groups', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class MemFamilyGroup extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    groupKind: {
      type: 'enum', enumName: 'mem_family_group_kind_enum',
      enum: ['household', 'corporate', 'school_class', 'team', 'club_chapter', 'embassy', 'other'],
      default: 'household',
    },
    primaryMembershipId: { type: 'uuid', reference: { table: 'mem_memberships', field: 'id', onDelete: 'SET NULL' } },
    primaryContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    billingContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    maxAllowedMembers: { type: 'integer' },
    currentMembersCount: { type: 'integer', default: 0 },
    sharedAddressJson: { type: 'jsonb' },
    sharedBenefitsPoolJson: { type: 'jsonb' },
    notes: { type: 'text' },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['primaryContactId'] },
    { columns: ['billingContactId'] },
  ]
}
