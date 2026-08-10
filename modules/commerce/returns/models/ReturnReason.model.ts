import { BaseModel, Model } from '@buildlish/core'

/**
 * ReturnReason — curated list shown to customers when they file.
 *
 * Standardising the codes lets merchants run analytics ("how many
 * 'wrong size' returns this month?") without parsing free text.
 *
 * `requiresPhoto` flags reasons where the merchant wants the
 * customer to upload a photo (damaged in transit) before
 * approving.
 */
@Model({
  tableName: 'commerce_return_reasons',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class ReturnReason extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 100, unique: true, required: true },
    label: { type: 'string', length: 200, required: true },
    description: { type: 'text' },

    /** Whether photo evidence is required before merchant approves. */
    requiresPhoto: { type: 'boolean', default: false },

    /** Whether the merchant typically pays the return shipping
     *  for this reason (defective: yes; changed mind: no). */
    coversReturnShipping: { type: 'boolean', default: false },

    /** Sequence on the customer-facing picker. */
    sequence: { type: 'integer', default: 10 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['isActive'] },
  ]
}
