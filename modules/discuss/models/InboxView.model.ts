import { BaseModel, Model } from '@buildlish/core'

/**
 * InboxView — a saved filter the user can switch to in one click.
 *
 * Like Gmail labels + Linear views — "Unassigned high-priority
 * WhatsApp", "My team's open conversations", "Awaiting customer
 * reply > 24h". The filter is a domain expression evaluated on
 * `discuss_conversations`.
 *
 * `pinned` views show in the channel rail under the system
 * defaults; non-pinned live under "More views".
 */
@Model({
  tableName: 'discuss_inbox_views',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class InboxView extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 100, unique: true },
    name: { type: 'string', length: 150, required: true },
    description: { type: 'text' },

    /** Domain expression — same shape as the rest of Buildlish.
     *  Evaluated against discuss_conversations.
     *  Example: [["stage","=","open"], ["assignedUserId","=","$me"]] */
    filter: { type: 'jsonb' },

    /** Visibility — `personal` shows only for the creator;
     *  `team` for members of `teamId`; `workspace` for everyone. */
    scope: {
      type: 'enum',
      enumName: 'discuss_inbox_view_scope',
      enum: ['personal', 'team', 'workspace'],
      default: 'personal',
    },
    teamId: { type: 'uuid', reference: { table: 'discuss_teams', onDelete: 'SET NULL' } },
    ownerId: { type: 'uuid' },

    /** Sort + column preferences for this view. */
    sortBy: { type: 'string', length: 100, default: 'lastMessageAt' },
    sortDir: { type: 'string', length: 10, default: 'desc' },
    columns: { type: 'array', arrayType: 'string' },

    pinned: { type: 'boolean', default: false },
    sequence: { type: 'integer', default: 100 },
    icon: { type: 'string', length: 40 },
    color: { type: 'string', length: 16 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['scope'] },
    { columns: ['ownerId'] },
    { columns: ['teamId'] },
  ]
}
