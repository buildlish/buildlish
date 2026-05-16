import { BaseModel, Model } from '@buildlish/core'

/**
 * ContactCategory — hierarchical taxonomy for contacts. Examples:
 *   Customers → Enterprise / SMB / Consumer
 *   Vendors   → Suppliers / Subcontractors / Utilities
 *   Leads     → Inbound / Outbound / Referral
 *
 * Cross-cutting structure — businesses extend this without touching code.
 */
@Model({
  tableName: 'contact_categories',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ContactCategory extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name:        { type: 'string', required: true, length: 120 },
    code:        { type: 'string', unique: true, length: 60 },
    description: { type: 'text' },

    parentId: { type: 'uuid',
                reference: { table: 'contact_categories', field: 'id', onDelete: 'SET NULL' } },

    // Used by UI to render coloured pills
    color: { type: 'color' },
    icon:  { type: 'string', length: 60 },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['parentId'] },
    { columns: ['isActive'] },
  ]
}
