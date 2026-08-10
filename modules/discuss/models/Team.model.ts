import { BaseModel, Model } from '@buildlish/core'

/**
 * Team — an internal group. Drives:
 *   • Assignment defaults on a channel
 *   • Membership for internal team rooms (channel kind=internal_team)
 *   • Routing rules ("if message mentions billing → assign to
 *     'finance' team")
 *   • Permission scoping (members of team X can see channel Y)
 */
@Model({
  tableName: 'discuss_teams',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class Team extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 100, unique: true, required: true },
    name: { type: 'string', length: 150, required: true },
    description: { type: 'text' },

    /** Display color in the inbox sidebar. */
    color: { type: 'string', length: 16 },
    icon: { type: 'string', length: 40 },

    /** Optional parent team — for nested departments. */
    parentTeamId: { type: 'uuid', reference: { table: 'discuss_teams', onDelete: 'SET NULL' } },

    /** Default channels this team monitors. UI uses this to seed
     *  the "My team's inbox" view for any member. */
    defaultChannelIds: { type: 'array', arrayType: 'uuid' },

    /** Default ai agent for this team's threads. */
    aiAgentCode: { type: 'string', length: 100 },

    /** Working hours — used by SLA computation. */
    workingHours: { type: 'jsonb', help: '{ timezone, mon: [{ start, end }], …, sun: [...] }' },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['parentTeamId'] },
  ]
}
