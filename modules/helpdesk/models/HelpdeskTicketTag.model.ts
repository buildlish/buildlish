import { BaseModel, Model } from '@buildlish/core'

/**
 * HelpdeskTicketTag — taxonomy catalog. Tickets carry a `tags` jsonb,
 * but the canonical catalog lives here so reports can group by tag
 * with stable codes and colors.
 */
@Model({
  tableName: 'helpdesk_ticket_tags',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class HelpdeskTicketTag extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    tagGroup: { type: 'string', length: 60 },                                   // 'product','severity','customer_journey'
    color: { type: 'string', length: 20 },
    icon: { type: 'string', length: 60 },
    sequence: { type: 'integer', default: 100 },

    parentTagId: { type: 'uuid', reference: { table: 'helpdesk_ticket_tags', field: 'id', onDelete: 'SET NULL' } },

    usageCount: { type: 'integer', default: 0 },
    lastUsedAt: { type: 'datetime' },
    isActive: { type: 'boolean', default: true, required: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['tagGroup', 'sequence'] },
    { columns: ['parentTagId'] },
  ]
}
