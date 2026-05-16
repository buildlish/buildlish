import { BaseModel, Model } from '@buildlish/core'

/**
 * ContactTag — lightweight, flat labels attached to contacts as a JSON
 * array of tag ids on Contact.tags. Use for marketing segments, VIP
 * flags, follow-up reminders, etc.
 */
@Model({
  tableName: 'contact_tags',
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class ContactTag extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name:  { type: 'string', required: true, length: 60 },
    color: { type: 'color' },

    isActive: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }
}
