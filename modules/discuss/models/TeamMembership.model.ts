import { BaseModel, Model } from '@buildlish/core'

/**
 * TeamMembership — join row between users and teams. One row per
 * (user, team) pair; the `role` column distinguishes lead vs.
 * member vs. observer for permission gating.
 */
@Model({
  tableName: 'discuss_team_memberships',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class TeamMembership extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    teamId: {
      type: 'uuid',
      required: true,
      reference: { table: 'discuss_teams', onDelete: 'CASCADE' },
    },
    userId: { type: 'uuid', required: true },

    role: {
      type: 'enum',
      enumName: 'discuss_team_role',
      enum: ['lead', 'member', 'observer'],
      default: 'member',
    },

    /** When the user joined the team. Distinct from createdAt so
     *  re-add doesn't reset history. */
    joinedAt: { type: 'datetime', default: 'CURRENT_TIMESTAMP' },

    /** Notification preferences for this team. Each user can mute
     *  one team without affecting their inbox-wide settings. */
    notifications: { type: 'jsonb', help: '{ mentions, all_messages, mute_until }' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['teamId', 'userId'], unique: true },
    { columns: ['userId'] },
  ]
}
