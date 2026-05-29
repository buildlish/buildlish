import { BaseModel, Model } from '@buildlish/core'

/**
 * EInvoiceAuditLog — append-only operational log per submission. Every
 * generate / sign / submit / poll / response / retry / cancel attempt
 * is one row. Tax authorities will ask for this exact trail during an
 * audit; we keep it permanent.
 */
@Model({
  tableName: 'acc_einvoice_audit_logs',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class EInvoiceAuditLog extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    submissionId: { type: 'uuid', reference: { table: 'acc_einvoice_submissions', field: 'id', onDelete: 'CASCADE' } },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    certificateId: { type: 'uuid', reference: { table: 'acc_einvoice_certificates', field: 'id', onDelete: 'SET NULL' } },

    eventKind: {
      type: 'enum',
      enumName: 'acc_einvoice_event_kind_enum',
      enum: ['generated', 'signed', 'qr_minted', 'submitted', 'polled', 'cleared', 'rejected', 'warning_received', 'cancel_requested', 'cancel_accepted', 'cancel_rejected', 'retry_scheduled', 'manual_override', 'cert_rotated'],
      required: true,
    },
    occurredAt: { type: 'datetime', required: true },

    httpStatus: { type: 'integer' },
    durationMs: { type: 'integer' },
    requestHeaders: { type: 'jsonb' },
    requestBodyExcerpt: { type: 'text' },                                                         // truncated
    responseBodyExcerpt: { type: 'text' },
    errorCode: { type: 'string', length: 100 },
    errorMessage: { type: 'string', length: 2000 },

    actorUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    actorKind: {
      type: 'enum',
      enumName: 'acc_einvoice_actor_kind_enum',
      enum: ['user', 'system', 'cron', 'webhook', 'mcp_agent'],
      required: true,
      default: 'system',
    },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['submissionId', 'occurredAt'] },
    { columns: ['invoiceId'] },
    { columns: ['eventKind', 'occurredAt'] },
    { columns: ['certificateId'] },
  ]
}
