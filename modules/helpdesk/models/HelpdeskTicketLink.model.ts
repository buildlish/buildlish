import { BaseModel, Model } from '@buildlish/core'

/**
 * HelpdeskTicketLink — polymorphic association of a ticket with any
 * other record (sales order, invoice, capital asset, lead, etc.). Used
 * for "tickets about this product", "tickets about this order", etc.
 */
@Model({
  tableName: 'helpdesk_ticket_links',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class HelpdeskTicketLink extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    ticketId: { type: 'uuid', required: true, reference: { table: 'helpdesk_tickets', field: 'id', onDelete: 'CASCADE' } },

    relatedModel: { type: 'string', required: true, length: 100 },
    relatedRecordId: { type: 'uuid', required: true },
    relatedRecordCode: { type: 'string', length: 100 },
    relatedRecordName: { type: 'string', length: 300 },

    linkKind: {
      type: 'enum',
      enumName: 'helpdesk_ticket_link_kind_enum',
      enum: ['references', 'caused_by', 'duplicate_of', 'related_to', 'blocks', 'blocked_by', 'fixed_in_release', 'merged_to'],
      default: 'references',
    },

    linkedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['ticketId'] },
    { columns: ['relatedModel', 'relatedRecordId'] },
    { columns: ['linkKind'] },
  ]
}
