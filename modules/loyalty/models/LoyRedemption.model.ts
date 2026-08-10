import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * LoyRedemption — one act of cashing in points for a reward. Carries
 * the voucher code issued, expiry, and the order it was applied
 * against. State machine: requested → fulfilled → used.
 */
@Model({ tableName: 'loy_redemptions', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class LoyRedemption extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    programId: { type: 'uuid', required: true, reference: { table: 'loy_programs', field: 'id', onDelete: 'CASCADE' } },
    memberId: { type: 'uuid', required: true, reference: { table: 'loy_members', field: 'id', onDelete: 'CASCADE' } },
    rewardId: { type: 'uuid', required: true, reference: { table: 'loy_rewards', field: 'id', onDelete: 'RESTRICT' } },
    code: { type: 'string', required: true, length: 60, unique: true },
    pointsSpent: { type: 'decimal', required: true, precision: 18, scale: 4 },
    cashTopUpPaid: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    currencyCode: { type: 'string', length: 3 },
    voucherCode: { type: 'string', length: 100, unique: true },
    voucherExpiresAt: { type: 'datetime' },
    state: {
      type: 'enum', enumName: 'loy_redemption_state_enum',
      enum: ['requested', 'fulfilled', 'voucher_issued', 'shipped', 'delivered', 'used_on_order', 'expired', 'cancelled', 'refunded_points', 'failed'],
      required: true, default: 'requested',
    },
    fulfilledAt: { type: 'datetime' },
    usedAt: { type: 'datetime' },
    expiredAt: { type: 'datetime' },
    cancelledAt: { type: 'datetime' },
    cancellationReason: { type: 'string', length: 300 },
    appliedToOrderId: { type: 'uuid', reference: { table: 'commerce_orders', field: 'id', onDelete: 'SET NULL' } },
    appliedToPosOrderId: { type: 'uuid', reference: { table: 'pos_orders', field: 'id', onDelete: 'SET NULL' } },
    shippingTrackingNumber: { type: 'string', length: 200 },
    shippingCarrier: { type: 'string', length: 100 },
    deliveryAddressJson: { type: 'jsonb' },
    notes: { type: 'string', length: 500 },
    requestedAt: { type: 'datetime', required: true, default: 'NOW()' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['voucherCode'], unique: true },
    { columns: ['memberId', 'state'] },
    { columns: ['rewardId', 'state'] },
    { columns: ['voucherExpiresAt'] },
  ]

  static async actionFulfill(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'fulfilled', fulfilledAt: now })
      eventBus.emit('loyalty:redemption_fulfilled', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} redemption(s) fulfilled`, type: 'success' as const }
  }
}
