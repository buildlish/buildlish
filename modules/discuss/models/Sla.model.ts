import { BaseModel, Model } from '@buildlish/core'

/**
 * Sla — service-level commitment per (channel, priority).
 *
 * One row per response-time target. The InboxRouter consults this
 * when a conversation transitions from `new` to `open` to set
 * `slaDueAt`. The scheduler nudges 15m + 5m before due.
 *
 * Working-hours-aware: if `respectWorkingHours` is true the timer
 * pauses outside the team's `workingHours` window. Matches the
 * Front/Intercom convention.
 */
@Model({
  tableName: 'discuss_slas',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class Sla extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', length: 150, required: true },

    /** Optional channel scope. Null = applies to all channels. */
    channelId: { type: 'uuid', reference: { table: 'discuss_channels', onDelete: 'CASCADE' } },
    /** Optional team scope. */
    teamId: { type: 'uuid', reference: { table: 'discuss_teams', onDelete: 'CASCADE' } },
    /** Optional priority scope. */
    priority: {
      type: 'enum',
      enumName: 'discuss_sla_priority',
      enum: ['low', 'normal', 'high', 'urgent'],
    },

    /** Time to first response, in minutes. */
    firstResponseMinutes: { type: 'integer', default: 60 },
    /** Time to resolution, in minutes. */
    resolutionMinutes: { type: 'integer' },

    respectWorkingHours: { type: 'boolean', default: true },

    /** Sequence — first matching row wins. */
    sequence: { type: 'integer', default: 100 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId'] },
    { columns: ['teamId'] },
    { columns: ['priority'] },
  ]
}
