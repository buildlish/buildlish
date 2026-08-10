import { BaseModel, Model } from '@buildlish/core'

/**
 * POSReceipt — printed/digital receipt artifact.
 *
 * One row per generated receipt (original + any reprints). Lets
 * us:
 *   • Re-issue a receipt without re-querying everything
 *   • Track who reprinted which receipt + why (audit)
 *   • Email/SMS the receipt to a customer via a delivery
 *     channel (sms, email, whatsapp) by writing the body once
 *
 * The `body` column stores the rendered receipt as plain text +
 * the printer-specific ESC/POS bytes (when applicable). For
 * digital delivery we render an HTML version into `bodyHtml`.
 */
@Model({
  tableName: 'pos_receipts',
  acl: true,
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
})
export class POSReceipt extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    orderId: {
      type: 'uuid',
      required: true,
      reference: { table: 'pos_orders', onDelete: 'CASCADE' },
    },

    kind: {
      type: 'enum',
      enumName: 'pos_receipt_kind',
      enum: ['original', 'reprint', 'kitchen', 'gift', 'tax_invoice'],
      default: 'original',
    },

    /** Plain-text rendering — what printer reads. */
    body: { type: 'text', required: true },
    /** HTML rendering — for digital delivery. */
    bodyHtml: { type: 'text' },

    /** Delivery state when the receipt was emailed / sent. */
    deliveredVia: {
      type: 'enum',
      enumName: 'pos_receipt_delivered_via',
      enum: ['printer', 'email', 'sms', 'whatsapp', 'in_app'],
    },
    deliveredTo: { type: 'string', length: 200 },
    deliveredAt: { type: 'datetime' },

    /** Reprint trail. */
    printedBy: { type: 'uuid' },
    reprintReason: { type: 'string', length: 200 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['orderId'] },
    { columns: ['kind'] },
  ]
}
