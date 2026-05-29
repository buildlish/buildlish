import { BaseModel, Model } from '@buildlish/core'

/**
 * TaxReturnSubmission — one e-filing attempt to the tax authority for
 * a TaxReturn. Many-to-one with TaxReturn (re-submits, amendments).
 * Stores the request, the authority response, the acknowledgement
 * number, and any audit warnings.
 */
@Model({
  tableName: 'acc_tax_return_submissions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class TaxReturnSubmission extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    returnId: { type: 'uuid', required: true, reference: { table: 'acc_tax_returns', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },

    channel: {
      type: 'enum',
      enumName: 'acc_tax_return_submission_channel_enum',
      enum: ['zatca_fatoora', 'uk_mtd', 'india_gstn', 'eu_oss', 'eta_egypt', 'mexico_sat', 'manual_portal_upload', 'paper'],
      required: true,
    },

    // ─── Authority response ────────────────────────────────────────
    authorityRefNumber: { type: 'string', length: 200 },
    authorityAcknowledgementId: { type: 'string', length: 200 },
    submittedAt: { type: 'datetime' },
    acknowledgedAt: { type: 'datetime' },

    // ─── Lifecycle ──────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_tax_return_submission_state_enum',
      enum: ['preparing', 'sending', 'acknowledged', 'accepted', 'rejected', 'partially_accepted', 'cancelled', 'superseded'],
      required: true,
      default: 'preparing',
    },
    isCurrent: { type: 'boolean', default: true, required: true },

    // ─── Payload / response ────────────────────────────────────────
    payloadFormat: {
      type: 'enum',
      enumName: 'acc_tax_return_payload_format_enum',
      enum: ['xml', 'json', 'csv', 'pdf', 'fixed_width'],
      default: 'xml',
    },
    payloadUrl: { type: 'string', length: 500 },                                                  // object-store path
    payloadHash: { type: 'string', length: 200 },
    responsePayloadUrl: { type: 'string', length: 500 },
    rejectionCode: { type: 'string', length: 100 },
    rejectionMessage: { type: 'text' },
    warnings: { type: 'jsonb' },

    // ─── Identity ──────────────────────────────────────────────────
    submittedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    submittedOnBehalfOfTaxpayerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },     // for accounting firms

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['returnId', 'sequence'] },
    { columns: ['returnId', 'isCurrent'] },
    { columns: ['state'] },
    { columns: ['channel'] },
    { columns: ['authorityRefNumber'] },
  ]
}
