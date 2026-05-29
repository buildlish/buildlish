import { BaseModel, Model } from '@buildlish/core'

/**
 * CashflowScenario — a named alternative future (Base / Best / Worst /
 * Hiring Plan B / Funding Closes). Scenarios layer adjustments over the
 * default signal set without modifying the source records.
 *
 *   - `adjustments` jsonb describes what changes: "delay AR by 30
 *     days", "skip Series B inflow", "double payroll for new hires".
 *   - One CashflowForecast computes against a scenario; rerunning the
 *     same forecast with a different scenarioId gives a side-by-side.
 */
@Model({
  tableName: 'acc_cashflow_scenarios',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CashflowScenario extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    scenarioKind: {
      type: 'enum',
      enumName: 'acc_cashflow_scenario_kind_enum',
      enum: ['base', 'optimistic', 'pessimistic', 'funding_closes', 'funding_delayed', 'hiring_plan', 'market_downturn', 'price_change', 'custom'],
      required: true,
      default: 'custom',
    },

    isDefault: { type: 'boolean', default: false },

    adjustments: { type: 'jsonb', required: true },
    /**
     * [{ kind: 'shift_signal'|'scale_signal'|'add_signal'|'remove_signal'|'change_probability',
     *    filter: {signalKind:'open_invoice', partnerId:'…'},
     *    delta: { days: 30, factor: 0.7, amount: …, confidencePct: 50 } }]
     */

    assumptions: { type: 'jsonb' },                                                                    // {newHiresQ1: 5, avgSalary: 7000, …}

    createdByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    sharedWithUserIds: { type: 'jsonb' },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['scenarioKind'] },
    { columns: ['isDefault'] },
  ]
}
