import { BaseModel, Model } from '@buildlish/core'

/**
 * ColDunningPolicy — declarative escalation ladder for overdue
 * receivables. A policy holds an ordered list of stages
 * (`stagesJson`) — each stage names the days-overdue trigger, the
 * channel, the template, and the optional auto-action (charge interest,
 * place on credit hold, refer to legal).
 */
@Model({ tableName: 'col_dunning_policies', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class ColDunningPolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    appliesToCustomerSegment: {
      type: 'enum', enumName: 'col_dunning_policy_segment_enum',
      enum: ['all', 'consumer', 'sme', 'enterprise', 'government', 'vip', 'high_risk', 'subscription_only', 'one_time_only', 'specific_country'],
      default: 'all',
    },
    appliesToCountryCodesJson: { type: 'jsonb' },
    appliesToCurrencyCodesJson: { type: 'jsonb' },
    minOverdueAmount: { type: 'decimal', precision: 18, scale: 4 },
    triggerOnDaysPastDue: { type: 'integer', default: 1 },
    stagesJson: { type: 'jsonb' },
    suspendOnCustomerHold: { type: 'boolean', default: true },
    skipDuringDispute: { type: 'boolean', default: true },
    chargeLateInterest: { type: 'boolean', default: false },
    lateInterestAnnualPct: { type: 'decimal', precision: 5, scale: 2 },
    chargeLateFee: { type: 'boolean', default: false },
    lateFeeAmount: { type: 'decimal', precision: 18, scale: 4 },
    lateFeePct: { type: 'decimal', precision: 5, scale: 2 },
    autoPlaceCreditHoldAfterDays: { type: 'integer' },
    autoReferToLegalAfterDays: { type: 'integer' },
    autoEscalateToManagerAfterDays: { type: 'integer' },
    defaultAssignedTeamCode: { type: 'string', length: 60 },
    defaultAssignedUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    priority: { type: 'integer', default: 100 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['isActive', 'priority'] },
  ]
}
