import { BaseModel, Model } from '@buildlish/core'

/**
 * EventsTicketType — sellable ticket category on an event: General,
 * VIP, Early Bird, Student, Sponsor, Press, Free Pass. Carries pricing,
 * quota, sale window, and access scope (which sessions/tracks unlock).
 */
@Model({ tableName: 'events_ticket_types', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class EventsTicketType extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    eventId: { type: 'uuid', required: true, reference: { table: 'events_events', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', required: true, length: 60 },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    ticketCategory: {
      type: 'enum', enumName: 'events_ticket_category_enum',
      enum: ['general', 'early_bird', 'vip', 'student', 'group', 'corporate', 'sponsor', 'speaker', 'press', 'staff', 'comp', 'donation', 'workshop_addon'],
      default: 'general',
    },
    price: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    currencyCode: { type: 'string', length: 3 },
    isFree: { type: 'boolean', default: false },
    salesOpenAt: { type: 'datetime' },
    salesCloseAt: { type: 'datetime' },
    quota: { type: 'integer' },
    quotaSold: { type: 'integer', default: 0 },
    quotaReserved: { type: 'integer', default: 0 },
    minPerOrder: { type: 'integer', default: 1 },
    maxPerOrder: { type: 'integer', default: 10 },
    requiresApproval: { type: 'boolean', default: false },
    requiresAccessCode: { type: 'boolean', default: false },
    accessCode: { type: 'string', length: 100 },
    grantsAccessToAllSessions: { type: 'boolean', default: true },
    grantedSessionIdsJson: { type: 'jsonb' },
    isHidden: { type: 'boolean', default: false },
    sequence: { type: 'integer', default: 10 },
    productId: { type: 'uuid', reference: { table: 'products', field: 'id', onDelete: 'SET NULL' } },
    revenueAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
  }
  static indexes = [
    { columns: ['eventId', 'sequence'] },
    { columns: ['eventId', 'code'], unique: true },
  ]
}
