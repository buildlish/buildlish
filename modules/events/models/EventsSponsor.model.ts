import { BaseModel, Model } from '@buildlish/core'

/**
 * EventsSponsor — sponsor/partner on an event. Carries tier, booth
 * assignment, deliverables checklist, and invoice link.
 */
@Model({ tableName: 'events_sponsors', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class EventsSponsor extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    eventId: { type: 'uuid', required: true, reference: { table: 'events_events', field: 'id', onDelete: 'CASCADE' } },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    companyName: { type: 'string', required: true, length: 200 },
    logoUrl: { type: 'string', length: 1000 },
    websiteUrl: { type: 'string', length: 500 },
    primaryContactName: { type: 'string', length: 200 },
    primaryContactEmail: { type: 'string', length: 300 },
    primaryContactPhone: { type: 'string', length: 50 },
    tier: {
      type: 'enum', enumName: 'events_sponsor_tier_enum',
      enum: ['title', 'platinum', 'gold', 'silver', 'bronze', 'community', 'media', 'in_kind', 'startup_alley', 'custom'],
      default: 'gold',
    },
    state: {
      type: 'enum', enumName: 'events_sponsor_state_enum',
      enum: ['prospect', 'pitched', 'negotiating', 'signed', 'invoiced', 'paid', 'fulfilled', 'declined'],
      default: 'prospect',
    },
    sponsorshipAmount: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    boothNumber: { type: 'string', length: 30 },
    boothLocation: { type: 'string', length: 200 },
    deliverablesJson: { type: 'jsonb' },
    deliverablesFulfilledCount: { type: 'integer', default: 0 },
    deliverablesTotalCount: { type: 'integer', default: 0 },
    contractSignedAt: { type: 'datetime' },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    notes: { type: 'text' },
    sequence: { type: 'integer', default: 10 },
  }
  static indexes = [
    { columns: ['eventId', 'tier'] },
    { columns: ['eventId', 'state'] },
    { columns: ['contactId'] },
  ]
}
