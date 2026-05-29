import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Blanket Order — a long-term standing agreement with a vendor for
 * estimated quantities at agreed prices over a period.
 *
 * Individual `PurchaseOrder` releases draw down against the blanket's
 * remaining commitment. Used for MRO supplies, services with recurring
 * call-offs, and volume deals.
 *
 *   draft → active → expiring → expired
 *                  ↘ cancelled
 *                  ↘ exhausted (full commitment consumed)
 */
@Model({
  tableName: 'ops_blanket_orders',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BlanketOrder extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // BO/2026/0001
    title: { type: 'string', length: 200 },
    description: { type: 'text' },

    // Parties
    vendorId: {
      type: 'uuid', required: true,
      reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' },
    },
    buyerId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Validity
    startDate: { type: 'date', required: true },
    endDate: { type: 'date', required: true },

    // Type
    blanketType: {
      type: 'enum',
      enumName: 'ops_blanket_order_type_enum',
      enum: ['quantity_based', 'value_based', 'time_based'],
      default: 'value_based',
    },

    // Items + agreed pricing
    items: { type: 'jsonb' },                                                // [{ variantId, qty, unitPrice, ... }]

    // Commitment
    totalCommitmentAmount: { type: 'decimal', precision: 18, scale: 4 },
    totalCommitmentQty: { type: 'decimal', precision: 18, scale: 4 },
    consumedAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    consumedQty: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    remainingAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    remainingQty: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // Release / call-off rules
    minReleaseAmount: { type: 'decimal', precision: 18, scale: 4 },
    maxReleaseAmount: { type: 'decimal', precision: 18, scale: 4 },
    releaseFrequency: {
      type: 'enum',
      enumName: 'ops_blanket_release_frequency_enum',
      enum: ['ad_hoc', 'weekly', 'monthly', 'quarterly'],
      default: 'ad_hoc',
    },

    // Terms
    paymentTermId: { type: 'uuid', reference: { table: 'acc_payment_terms', field: 'id', onDelete: 'SET NULL' } },
    incoterm: { type: 'string', length: 10 },
    deliveryLeadDays: { type: 'integer' },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_blanket_order_state_enum',
      enum: ['draft', 'active', 'expiring', 'expired', 'exhausted', 'cancelled'],
      default: 'draft',
      required: true,
    },
    activatedAt: { type: 'datetime' },

    // Renewal
    autoRenew: { type: 'boolean', default: false },
    renewalPeriodMonths: { type: 'integer' },
    nextRenewalDate: { type: 'date' },

    // Documents
    contractUrl: { type: 'string', length: 500 },
    attachments: { type: 'jsonb' },

    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['vendorId'] },
    { columns: ['state'] },
    { columns: ['startDate', 'endDate'] },
  ]

  static async actionActivate(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state === 'active') continue
      await (this as any).update(id, { state: 'active', activatedAt: now })
      eventBus.emit('blanket_order:activated', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} blanket order(s) activated`, type: 'success' as const }
  }

  static async actionExpire(ids: string[]) {
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state === 'expired') continue
      await (this as any).update(id, { state: 'expired' })
      eventBus.emit('blanket_order:expired', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} blanket order(s) expired`, type: 'warning' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('blanket_order:cancelled', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} blanket order(s) cancelled`, type: 'warning' as const }
  }
}
