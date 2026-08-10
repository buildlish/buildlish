import { BaseModel, Model } from '@buildlish/core'

/**
 * LoyTransaction — append-only ledger of every points movement. Every
 * earn / redeem / expire / adjust / transfer rolls forward the
 * member's `pointsBalance`. Always traceable back to the originating
 * order / review / referral / admin user.
 */
@Model({ tableName: 'loy_transactions', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class LoyTransaction extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    programId: { type: 'uuid', required: true, reference: { table: 'loy_programs', field: 'id', onDelete: 'CASCADE' } },
    memberId: { type: 'uuid', required: true, reference: { table: 'loy_members', field: 'id', onDelete: 'CASCADE' } },
    transactionKind: {
      type: 'enum', enumName: 'loy_transaction_kind_enum',
      enum: ['earn', 'redeem', 'expire', 'adjust_credit', 'adjust_debit', 'reverse_earn', 'reverse_redeem', 'transfer_in', 'transfer_out', 'bonus', 'forfeit_inactivity', 'forfeit_termination'],
      required: true, default: 'earn',
    },
    points: { type: 'decimal', required: true, precision: 18, scale: 4 },
    balanceAfter: { type: 'decimal', precision: 18, scale: 4 },
    occurredAt: { type: 'datetime', required: true, default: 'NOW()' },
    expiresAt: { type: 'datetime' },
    earnRuleId: { type: 'uuid', reference: { table: 'loy_earn_rules', field: 'id', onDelete: 'SET NULL' } },
    rewardId: { type: 'uuid', reference: { table: 'loy_rewards', field: 'id', onDelete: 'SET NULL' } },
    redemptionId: { type: 'uuid', reference: { table: 'loy_redemptions', field: 'id', onDelete: 'SET NULL' } },
    referralId: { type: 'uuid', reference: { table: 'loy_referrals', field: 'id', onDelete: 'SET NULL' } },
    sourceOrderId: { type: 'uuid', reference: { table: 'commerce_orders', field: 'id', onDelete: 'SET NULL' } },
    sourcePosOrderId: { type: 'uuid', reference: { table: 'pos_orders', field: 'id', onDelete: 'SET NULL' } },
    sourceSalesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'SET NULL' } },
    relatedRecordType: { type: 'string', length: 100 },
    relatedRecordId: { type: 'uuid' },
    sourceAmount: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    reasonCode: {
      type: 'enum', enumName: 'loy_transaction_reason_enum',
      enum: ['order_placed', 'review_left', 'referral_completed', 'birthday', 'anniversary', 'profile_completed', 'subscription_renewed', 'manual_goodwill', 'fraud_clawback', 'order_refunded', 'system_correction', 'inactivity', 'program_termination', 'other'],
    },
    description: { type: 'string', length: 500 },
    issuedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reversalOfTransactionId: { type: 'uuid', reference: { table: 'loy_transactions', field: 'id', onDelete: 'SET NULL' } },
    isReversed: { type: 'boolean', default: false },
  }
  static indexes = [
    { columns: ['memberId', 'occurredAt'] },
    { columns: ['programId', 'transactionKind', 'occurredAt'] },
    { columns: ['expiresAt'] },
    { columns: ['sourceOrderId'] },
  ]
}
