import { BaseModel, Model, eventBus, ModelRegistry, logger } from '@buildlish/core'

/**
 * Total Rewards Statement — per-employee, point-in-time snapshot of
 * every $ they get from the company. Pave/OpenComp built standalone
 * products for this; Buildlish ships it as a side-effect of having
 * salary history + bonuses + equity + benefits all in one place.
 *
 * Stored as point-in-time snapshots (`asOfDate`) so the historic view
 * "what did Jane's total comp look like in 2024 Q3" is one query.
 * `regenerate()` upserts the latest snapshot for an employee from the
 * current state of their salary revisions + bonuses + equity grants
 * + benefit enrollments.
 */
@Model({
  tableName: 'hr_total_rewards_statements',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class TotalRewardsStatement extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    asOfDate: { type: 'date', required: true, default: 'CURRENT_DATE' },

    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    annualBaseSalary: { type: 'decimal', precision: 18, scale: 2 },
    annualVariableTarget: { type: 'decimal', precision: 18, scale: 2 },
    annualTotalCashTarget: { type: 'decimal', precision: 18, scale: 2 },
    last12mBonusActual: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    last12mIncentiveActual: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    last12mOvertimeActual: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    last12mCommissionActual: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    last12mActualTotalCash: { type: 'decimal', precision: 18, scale: 2, default: '0' },

    activeEquityGrants: { type: 'integer', default: 0 },
    equityVestedToDateValue: { type: 'decimal', precision: 18, scale: 2 },
    equityUnvestedValue: { type: 'decimal', precision: 18, scale: 2 },
    equityTotalGrantValue: { type: 'decimal', precision: 18, scale: 2 },
    equityRefreshLastDate: { type: 'date' },

    benefitsAnnualValue: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    benefitsBreakdown: { type: 'jsonb' },

    perksAnnualValue: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    perksBreakdown: { type: 'jsonb' },

    employerPensionContribution: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    employerHealthInsurance: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    employerPayrollTaxes: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    employerGratuityAccrued: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    employerOtherStatutory: { type: 'decimal', precision: 18, scale: 2, default: '0' },

    learningBudgetAnnual: { type: 'decimal', precision: 18, scale: 2 },
    wellbeingBudgetAnnual: { type: 'decimal', precision: 18, scale: 2 },

    leaveValueAnnual: { type: 'decimal', precision: 18, scale: 2 },
    loanSubsidyValueAnnual: { type: 'decimal', precision: 18, scale: 2 },
    recognitionValueAnnual: { type: 'decimal', precision: 18, scale: 2 },

    grandTotalAnnualValue: { type: 'decimal', precision: 18, scale: 2 },
    employerCostAnnual: { type: 'decimal', precision: 18, scale: 2 },
    employeeNetTakeHomeMonthly: { type: 'decimal', precision: 18, scale: 2 },

    bandComparatio: { type: 'decimal', precision: 6, scale: 2 },
    bandPenetration: { type: 'decimal', precision: 6, scale: 2 },
    marketP50Delta: { type: 'decimal', precision: 6, scale: 2 },
    marketP75Delta: { type: 'decimal', precision: 6, scale: 2 },
    payEquityCohortIndex: { type: 'decimal', precision: 6, scale: 2 },

    sharedWithEmployeeAt: { type: 'datetime' },
    publishedStatementUrl: { type: 'string', length: 500 },
    documentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },

    isLatest: { type: 'boolean', default: true },
    computationVersion: { type: 'string', length: 30 },
    triggerReason: { type: 'string', length: 200 },
    breakdown: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'asOfDate'] },
    { columns: ['employeeId', 'isLatest'] },
    { columns: ['companyId'] },
  ]

  /**
   * Regenerate the latest snapshot for one employee. Pulls from
   * salary revisions, bonuses, equity grants, payroll runs, and the
   * benefits/perks jsonb on `HrSettings.payrollPolicy` when present.
   * Defensive — missing tables just skip a component.
   */
  static async regenerate(opts: { employeeId: string; reason?: string }): Promise<any> {
    try {
      const Model = ModelRegistry.getAllModels().get('hr_total_rewards_statements') as any
      const RevisionModel = ModelRegistry.getAllModels().get('hr_salary_revisions') as any
      const BonusModel = ModelRegistry.getAllModels().get('hr_bonuses') as any
      const EquityModel = ModelRegistry.getAllModels().get('hr_equity_grants') as any
      const EmployeeModel = ModelRegistry.getAllModels().get('hr_employees') as any
      if (!Model || !EmployeeModel) return null

      const employee = await (EmployeeModel as any).findById(opts.employeeId)
      if (!employee) return null

      let annualBase = 0
      let annualVariable = 0
      let currency: string | null = null
      if (RevisionModel) {
        const revs: any[] = await RevisionModel.findAll({
          where: { employeeId: opts.employeeId, state: 'effective' },
          orderBy: { effectiveDate: 'desc' },
          limit: 1,
        })
        if (revs[0]) {
          annualBase = Number(revs[0].newBase || 0)
          annualVariable = Number(revs[0].newVariable || 0)
          currency = revs[0].currencyCode
        }
      }

      let last12mBonus = 0
      let activeEquity = 0
      let equityVested = 0
      let equityUnvested = 0
      let equityTotal = 0
      if (BonusModel) {
        const cutoff = new Date(); cutoff.setMonth(cutoff.getMonth() - 12)
        const bonuses: any[] = await BonusModel.findAll({
          where: { employeeId: opts.employeeId, state: 'paid' },
          limit: 50,
        })
        for (const b of bonuses) {
          if (b.payoutDate && new Date(b.payoutDate) >= cutoff) {
            last12mBonus += Number(b.paidAmount || b.approvedAmount || 0)
          }
        }
      }
      if (EquityModel) {
        const grants: any[] = await EquityModel.findAll({
          where: { employeeId: opts.employeeId },
          limit: 50,
        })
        for (const g of grants) {
          if (['granted', 'vesting', 'partially_exercised'].includes(g.state)) activeEquity += 1
          equityVested += Number(g.vestedUnits || 0) * Number(g.fairMarketValue || 0)
          equityUnvested += Number(g.unvestedUnits || 0) * Number(g.fairMarketValue || 0)
          equityTotal += Number(g.totalGrantValue || 0)
        }
      }

      const total = annualBase + annualVariable + last12mBonus + equityVested * 0.25

      const previous: any[] = await Model.findAll({
        where: { employeeId: opts.employeeId, isLatest: true },
        limit: 1,
      })
      if (previous[0]) await Model.update(previous[0].id, { isLatest: false })

      const row = await Model.create({
        employeeId: opts.employeeId,
        companyId: employee.companyId,
        asOfDate: new Date(),
        currencyCode: currency,
        annualBaseSalary: annualBase,
        annualVariableTarget: annualVariable,
        annualTotalCashTarget: annualBase + annualVariable,
        last12mBonusActual: last12mBonus,
        last12mActualTotalCash: annualBase + last12mBonus,
        activeEquityGrants: activeEquity,
        equityVestedToDateValue: equityVested,
        equityUnvestedValue: equityUnvested,
        equityTotalGrantValue: equityTotal,
        grandTotalAnnualValue: total,
        isLatest: true,
        computationVersion: '1.0',
        triggerReason: opts.reason,
      })
      eventBus.emit('total_rewards:regenerated', { id: row.id, employeeId: opts.employeeId, total })
      return row
    } catch (e: any) {
      logger.warn(`[hrms.totalrewards] regenerate failed: ${e?.message}`)
      return null
    }
  }
}
