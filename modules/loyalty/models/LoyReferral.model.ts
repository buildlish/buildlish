import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * LoyReferral — friend-gets-friend tracking. Captures the share, the
 * click, the signup, the qualifying purchase, and the awarded bonuses
 * for both referrer and referee.
 */
@Model({ tableName: 'loy_referrals', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class LoyReferral extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    programId: { type: 'uuid', required: true, reference: { table: 'loy_programs', field: 'id', onDelete: 'CASCADE' } },
    referrerMemberId: { type: 'uuid', required: true, reference: { table: 'loy_members', field: 'id', onDelete: 'CASCADE' } },
    refereeMemberId: { type: 'uuid', reference: { table: 'loy_members', field: 'id', onDelete: 'SET NULL' } },
    refereeEmail: { type: 'string', length: 300 },
    refereeName: { type: 'string', length: 200 },
    refereePhone: { type: 'string', length: 50 },
    referralCode: { type: 'string', required: true, length: 60 },
    shareChannel: {
      type: 'enum', enumName: 'loy_referral_share_channel_enum',
      enum: ['email', 'sms', 'whatsapp', 'facebook', 'instagram', 'tiktok', 'twitter', 'linkedin', 'copy_link', 'qr_code', 'in_app', 'word_of_mouth'],
    },
    state: {
      type: 'enum', enumName: 'loy_referral_state_enum',
      enum: ['shared', 'invited', 'clicked', 'signed_up', 'qualified_purchase', 'rewarded', 'expired', 'cancelled', 'fraud_blocked'],
      required: true, default: 'shared',
    },
    sharedAt: { type: 'datetime', required: true, default: 'NOW()' },
    clickedAt: { type: 'datetime' },
    signedUpAt: { type: 'datetime' },
    qualifiedAt: { type: 'datetime' },
    rewardedAt: { type: 'datetime' },
    expiresAt: { type: 'datetime' },
    referrerPointsAwarded: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    refereePointsAwarded: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    qualifyingOrderId: { type: 'uuid', reference: { table: 'commerce_orders', field: 'id', onDelete: 'SET NULL' } },
    qualifyingOrderAmount: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    fraudFlag: { type: 'boolean', default: false },
    fraudReason: { type: 'string', length: 300 },
    ipAddress: { type: 'string', length: 64 },
    userAgent: { type: 'string', length: 500 },
    notes: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['programId', 'state'] },
    { columns: ['referrerMemberId', 'state'] },
    { columns: ['refereeMemberId'] },
    { columns: ['refereeEmail'] },
    { columns: ['referralCode'] },
  ]

  static async actionMarkFraud(ids: string[], reason?: string) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'fraud_blocked', fraudFlag: true, fraudReason: reason })
      eventBus.emit('loyalty:referral_blocked_as_fraud', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} referral(s) blocked as fraud`, type: 'warning' as const }
  }
}
