import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'sales_team_members',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class SalesTeamMember extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    teamId: { type: 'uuid', required: true, reference: { table: 'sales_teams', field: 'id', onDelete: 'CASCADE' } },
    userId: { type: 'uuid', required: true, reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },

    role: {
      type: 'enum',
      enumName: 'sales_team_member_role_enum',
      enum: ['member', 'manager'],
      default: 'member'
    },

    is_active: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['teamId', 'userId'], unique: true },
    { columns: ['teamId'] },
    { columns: ['userId'] },
  ]

  static relations = {
    team: { type: 'belongsTo', model: 'SalesTeam', foreignKey: 'teamId' },
    user: { type: 'belongsTo', model: 'User', foreignKey: 'userId' },
  }
}
