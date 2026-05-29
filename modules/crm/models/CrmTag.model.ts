import { BaseModel, Model } from '@buildlish/core'

/**
 * CrmTag — coloured pill attached to leads. Stored as a jsonb array
 * of tag ids on the lead. Use for ad-hoc segmentation: "Hot", "ICP-fit",
 * "Demo'd", "Follow-up Q4", etc.
 */
@Model({
  tableName: 'crm_tags',
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class CrmTag extends BaseModel {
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
