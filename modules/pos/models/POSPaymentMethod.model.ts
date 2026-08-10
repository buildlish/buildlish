import { BaseModel, Model } from '@buildlish/core'

/**
 * POSPaymentMethod — one tender type a register accepts.
 *
 * Each config picks WHICH methods are enabled + their order on
 * the payment screen. Methods carry behaviour flags:
 *
 *   • `requiresElectronic` — card / wallet → no change due
 *   • `allowsChange`       — cash only
 *   • `producesReceipt`    — voucher / gift card → may print a
 *                            balance receipt as well as the order one
 *   • `journalCode`        — accounting link; the daily Z-report
 *                            posts session totals to this journal
 */
@Model({
  tableName: 'pos_payment_methods',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A tender type the POS accepts (cash, card, wallet, voucher).',
    module: 'pos',
    nameField: 'name',
  },
})
export class POSPaymentMethod extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 100, unique: true, required: true },
    name: { type: 'string', length: 100, required: true },

    kind: {
      type: 'enum',
      enumName: 'pos_payment_method_kind',
      enum: ['cash', 'card', 'wallet', 'voucher', 'bank_transfer', 'tab', 'other'],
      required: true,
    },

    /** Cash = false, electronic = true. Drives the "no change due"
     *  rule on card payments. */
    requiresElectronic: { type: 'boolean', default: false },
    allowsChange: { type: 'boolean', default: false },
    producesReceipt: { type: 'boolean', default: false },

    /** Accounting journal — soft link so the POS works without
     *  accounting installed. */
    journalCode: { type: 'string', length: 100 },

    icon: { type: 'string', length: 40 },
    color: { type: 'string', length: 16 },

    /** Order this appears on the touch-screen payment grid. */
    sequence: { type: 'integer', default: 10 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['kind'] },
    { columns: ['isActive'] },
  ]
}
