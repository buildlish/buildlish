import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Equity grant — options / RSUs / phantom shares / cash-equivalent
 * awarded to an employee with its own vesting schedule. Carries the
 * grant fundamentals; per-tranche vesting is stored in the metadata
 * jsonb so different vesting cliffs/ratios don't fragment the schema.
 */
@Model({
  tableName: 'hr_equity_grants',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EquityGrant extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    cycleId: { type: 'uuid', reference: { table: 'hr_increment_cycles', field: 'id', onDelete: 'SET NULL' } },

    grantType: {
      type: 'enum',
      enumName: 'hr_equity_grant_type_enum',
      enum: ['iso', 'nso', 'rsu', 'psu', 'restricted_stock', 'phantom', 'sar', 'espp', 'cash_equivalent'],
      required: true,
    },
    grantReason: {
      type: 'enum',
      enumName: 'hr_equity_grant_reason_enum',
      enum: ['new_hire', 'annual_refresh', 'promotion', 'retention', 'milestone', 'spot_award', 'ipo_pool', 'other'],
      default: 'new_hire',
    },

    grantDate: { type: 'date', required: true },
    boardApprovalDate: { type: 'date' },
    accelerationOnChangeOfControl: { type: 'boolean', default: false },

    units: { type: 'decimal', precision: 18, scale: 4 },
    strikePrice: { type: 'decimal', precision: 18, scale: 4 },
    fairMarketValue: { type: 'decimal', precision: 18, scale: 4 },
    totalGrantValue: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },

    vestingTotalMonths: { type: 'integer' },
    vestingCliffMonths: { type: 'integer' },
    vestingFrequency: {
      type: 'enum',
      enumName: 'hr_equity_grant_vesting_freq_enum',
      enum: ['monthly', 'quarterly', 'half_yearly', 'annual', 'milestone_based', 'custom'],
      default: 'monthly',
    },
    vestingStartDate: { type: 'date' },
    vestingEndDate: { type: 'date' },
    vestedUnits: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    unvestedUnits: { type: 'decimal', precision: 18, scale: 4 },
    exercisedUnits: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    forfeitedUnits: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    expirationDate: { type: 'date' },
    postTerminationExerciseDays: { type: 'integer' },

    vestingSchedule: { type: 'jsonb' },
    documentUrl: { type: 'string', length: 500 },
    capTablePlanCode: { type: 'string', length: 100 },

    state: {
      type: 'enum',
      enumName: 'hr_equity_grant_state_enum',
      enum: ['draft', 'board_pending', 'granted', 'vesting', 'partially_exercised', 'fully_exercised', 'forfeited', 'expired', 'cancelled'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
  }

  static indexes = [
    { columns: ['employeeId'] },
    { columns: ['cycleId'] },
    { columns: ['grantType'] },
    { columns: ['state'] },
    { columns: ['grantDate'] },
  ]

  static async actionGrant(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || !['draft', 'board_pending'].includes(g.state)) continue
      await (this as any).update(id, { state: 'granted' })
      eventBus.emit('equity_grant:granted', { id, ...g })
    }
    return { effect: 'reload' as const, message: `${ids.length} grant(s) granted`, type: 'success' as const }
  }

  static async actionForfeit(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || g.state === 'forfeited') continue
      await (this as any).update(id, { state: 'forfeited', forfeitedUnits: g.unvestedUnits })
      eventBus.emit('equity_grant:forfeited', { id, ...g })
    }
    return { effect: 'reload' as const, message: `${ids.length} grant(s) forfeited`, type: 'warning' as const }
  }
}
