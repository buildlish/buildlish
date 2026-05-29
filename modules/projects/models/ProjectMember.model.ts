import { BaseModel, Model } from '@buildlish/core'

/**
 * Project Member — junction of user × project with a role.
 * Used for permissions, time-tracking allocation, and capacity reports.
 */
@Model({
  tableName: 'project_members',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectMember extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    projectId: { type: 'uuid', required: true,
                 reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },
    userId:    { type: 'uuid', required: true,
                 reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },

    role: {
      type: 'enum',
      enumName: 'project_member_role_enum',
      enum: ['manager', 'lead', 'contributor', 'viewer', 'reviewer', 'sponsor'],
      default: 'contributor',
      required: true,
    },

    allocationPercent: { type: 'decimal', precision: 5, scale: 2, default: '100',
                         help: '% of this user\'s time allocated to the project' },
    hourlyRate:        { type: 'decimal', precision: 12, scale: 4,
                         help: 'Project-specific rate; falls back to project rate' },
    currencyId:        { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    currencyCode:      { type: 'string', length: 3 },

    joinedAt: { type: 'date' },
    leftAt:   { type: 'date' },

    isActive: { type: 'boolean', default: true },
    notes:    { type: 'text' },
  }

  static indexes = [
    { columns: ['projectId', 'userId'], unique: true },
    { columns: ['userId'] },
  ]
}
