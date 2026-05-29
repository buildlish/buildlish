import { BaseModel, Model } from '@buildlish/core'

/**
 * CrmLostReason — categorise why deals are lost so reporting can
 * point at the real culprit ("Price", "Lost to competitor", "Timing").
 * Required when a lead moves into a stage flagged isLost.
 */
@Model({
  tableName: 'crm_lost_reasons',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CrmLostReason extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name:        { type: 'string', required: true, length: 120 },
    code:        { type: 'string', unique: true, length: 60 },
    description: { type: 'text' },

    color:    { type: 'color' },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true, index: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }
}
