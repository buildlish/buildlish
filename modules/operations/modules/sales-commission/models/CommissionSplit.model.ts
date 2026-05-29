import { BaseModel, Model } from '@buildlish/core'

/**
 * CommissionSplit — divides a single accrual across multiple reps when
 * more than one person worked the deal (AE + SDR + manager override +
 * partner referral). Sum of splitPct across siblings = 100.
 */
@Model({
  tableName: 'ops_commission_splits',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CommissionSplit extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    accrualId: { type: 'uuid', required: true, reference: { table: 'ops_commission_accruals', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },

    salesRepUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'RESTRICT' } },
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },         // external referrer/partner
    salesTeamId: { type: 'uuid', reference: { table: 'ops_sales_teams', field: 'id', onDelete: 'SET NULL' } },
    roleCode: { type: 'string', length: 60 },                                   // 'AE','SDR','referrer'

    splitKind: {
      type: 'enum',
      enumName: 'ops_commission_split_kind_enum',
      enum: ['primary', 'co_seller', 'sdr_assist', 'manager_override', 'partner_referral', 'team_bonus_recipient'],
      required: true,
      default: 'primary',
    },
    splitPct: { type: 'decimal', precision: 5, scale: 2, required: true },       // % of accrual

    netAmount: { type: 'decimal', precision: 24, scale: 6, required: true },
    currencyCode: { type: 'string', length: 3 },

    payoutId: { type: 'uuid', reference: { table: 'ops_commission_payouts', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'ops_commission_split_state_enum',
      enum: ['provisional', 'approved', 'paid', 'reversed', 'disputed', 'cancelled'],
      required: true,
      default: 'provisional',
    },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['accrualId', 'sequence'] },
    { columns: ['salesRepUserId', 'state'] },
    { columns: ['payoutId'] },
  ]
}
