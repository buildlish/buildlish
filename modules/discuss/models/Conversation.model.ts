import { BaseModel, Model } from '@buildlish/core'

/**
 * Conversation — one thread on one channel with one peer (or
 * group). Lifecycle: new → open → pending/snoozed → resolved.
 *
 * `externalId` is the adapter's identifier for the thread — the
 * WhatsApp wa_id, Slack thread_ts, email Message-ID chain head,
 * Instagram conversation id. The InboxRouter dedupes inbound by
 * `(channelId, externalId)` so re-deliveries don't fork the thread.
 *
 * `assignedTeamId`/`assignedUserId` mirror Front/Intercom — first
 * to claim wins; reassignment is a normal update. `aiAgentCode`
 * overrides the channel default for per-thread overrides ("this
 * one's escalated, use the senior agent").
 *
 * SLA: `slaDueAt` is computed on inbound from the channel's SLA
 * config; the scheduler nudges 15 / 5 minutes before due.
 *
 * Cross-links to CRM are denormalised (`crmLeadId`,
 * `crmAccountId`) — lets the conversation view show the linked
 * deal without joining. The graph still owns the relation as a
 * `relation` node so skills can attach to "discuss ↔ crm".
 */
@Model({
  tableName: 'discuss_conversations',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'One thread of messages with one peer or group.',
    module: 'discuss',
    nameField: 'title',
    summaryFields: ['stage', 'assignedTeamId', 'lastMessageAt', 'unreadCount'],
    approvalRequired: ['delete'],
  },
  workflow: {
    field: 'stage',
    states: {
      new:      { label: 'New',      sequence: 10, color: '#0EA5E9' },
      open:     { label: 'Open',     sequence: 20, color: '#7C3AED' },
      pending:  { label: 'Pending',  sequence: 30, color: '#F59E0B' },
      snoozed:  { label: 'Snoozed',  sequence: 40, color: '#94A3B8' },
      resolved: { label: 'Resolved', sequence: 50, color: '#10B981' },
    },
    transitions: [
      { from: 'new',     to: 'open',     groups: ['discuss_agent'] },
      { from: 'new',     to: 'resolved', groups: ['discuss_agent'] },
      { from: 'open',    to: 'pending' },
      { from: 'open',    to: 'snoozed' },
      { from: 'open',    to: 'resolved' },
      { from: 'pending', to: 'open' },
      { from: 'pending', to: 'resolved' },
      { from: 'snoozed', to: 'open' },
      { from: 'resolved', to: 'open' },
    ],
  },
})
export class Conversation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    channelId: {
      type: 'uuid',
      required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },
    externalId: { type: 'string', length: 200, help: 'Adapter-side thread id.' },

    title: { type: 'string', length: 250 },

    /** Snapshot of who's in this thread. Each entry:
     *    { kind: 'contact'|'user'|'agent', id, display, avatarUrl } */
    participants: { type: 'jsonb' },

    stage: {
      type: 'enum',
      enumName: 'discuss_conversation_stage',
      enum: ['new', 'open', 'pending', 'snoozed', 'resolved'],
      default: 'new',
    },

    assignedTeamId: { type: 'uuid', reference: { table: 'discuss_teams', onDelete: 'SET NULL' } },
    assignedUserId: { type: 'uuid' },
    aiAgentCode: { type: 'string', length: 100, help: 'Overrides channel default.' },

    labels: { type: 'array', arrayType: 'string' },

    priority: {
      type: 'enum',
      enumName: 'discuss_conversation_priority',
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal',
    },

    slaDueAt: { type: 'datetime' },
    lastMessageAt: { type: 'datetime' },
    unreadCount: { type: 'integer', default: 0 },

    /** Optional CRM anchor — lets the view show the linked deal /
     *  account without joining the graph. */
    crmLeadId: { type: 'uuid' },
    crmAccountId: { type: 'uuid' },
    contactId: { type: 'uuid' },

    /** AI-derived classification — set by the `classify_intent`
     *  skill on first inbound. UI surfaces this as a soft label. */
    intent: { type: 'string', length: 100 },
    intentConfidence: { type: 'float' },

    /** Snoozed-until — when stage='snoozed' the scheduler flips
     *  it back to 'open' at this time. */
    snoozedUntil: { type: 'datetime' },

    /** Resolution data — populated when stage='resolved'. Lets us
     *  measure first-response + resolution times by channel + agent. */
    firstResponseAt: { type: 'datetime' },
    resolvedAt: { type: 'datetime' },
    resolvedBy: { type: 'uuid' },
    resolution: { type: 'jsonb' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId', 'externalId'], unique: true },
    { columns: ['channelId'] },
    { columns: ['stage'] },
    { columns: ['assignedTeamId'] },
    { columns: ['assignedUserId'] },
    { columns: ['priority'] },
    { columns: ['lastMessageAt'] },
    { columns: ['slaDueAt'] },
    { columns: ['crmLeadId'] },
    { columns: ['crmAccountId'] },
  ]
}
