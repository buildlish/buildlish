import { BaseModel, Model } from '@buildlish/core'

/**
 * HelpdeskCannedResponse — saved reply templates. Variables get
 * substituted at send time: {{customerName}}, {{ticketCode}},
 * {{orderTrackingUrl}}, etc.
 */
@Model({
  tableName: 'helpdesk_canned_responses',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class HelpdeskCannedResponse extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    category: { type: 'string', length: 60 },                                   // 'greeting','closing','refund','shipping_delay'
    queueIds: { type: 'jsonb' },                                                // restrict to specific queues
    languageCode: { type: 'string', length: 10 },

    subject: { type: 'string', length: 300 },
    bodyHtml: { type: 'text' },
    bodyText: { type: 'text' },

    availableVariables: { type: 'jsonb' },                                      // ['customerName','ticketCode','assigneeName']
    attachmentDocumentIds: { type: 'jsonb' },

    usageCount: { type: 'integer', default: 0 },
    lastUsedAt: { type: 'datetime' },

    isActive: { type: 'boolean', default: true, required: true },
    requiresApproval: { type: 'boolean', default: false },
    createdByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['category'] },
    { columns: ['languageCode'] },
    { columns: ['isActive'] },
  ]
}
