import { BaseModel, Model, eventBus, ModelRegistry, logger } from '@buildlish/core'

/**
 * Employee retention score — append-only snapshot of an employee's
 * predicted retention risk. Each row contains the composite score,
 * the band, the contributing signals (jsonb), and the trend vs the
 * previous snapshot.
 *
 * Buildlish edge: this score is computable on day-zero from data
 * already in the system (comp history, leaves, attendance, etc.) —
 * no surveys required to bootstrap. Survey responses then refine it
 * over time.
 *
 * Score bands (lower = higher risk):
 *   0-30   = imminent risk
 *   30-50  = high risk
 *   50-65  = medium risk
 *   65-80  = low risk
 *   80+    = retention strong
 */
@Model({
  tableName: 'hr_employee_retention_scores',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class EmployeeRetentionScore extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    asOfDate: { type: 'date', required: true, default: 'CURRENT_DATE' },

    overallScore: { type: 'decimal', precision: 5, scale: 2 },
    band: {
      type: 'enum',
      enumName: 'hr_emp_retention_band_enum',
      enum: ['retention_strong', 'low_risk', 'medium_risk', 'high_risk', 'imminent_risk', 'insufficient_data'],
      default: 'insufficient_data',
      required: true,
    },
    bandPrevious: {
      type: 'enum',
      enumName: 'hr_emp_retention_band_prev_enum',
      enum: ['retention_strong', 'low_risk', 'medium_risk', 'high_risk', 'imminent_risk', 'insufficient_data'],
    },
    trendDelta: { type: 'decimal', precision: 6, scale: 2 },
    trendDirection: {
      type: 'enum',
      enumName: 'hr_emp_retention_trend_enum',
      enum: ['improving', 'stable', 'worsening', 'volatile'],
    },

    triggeredSignals: { type: 'jsonb' },
    triggeredSignalCount: { type: 'integer', default: 0 },
    topContributingSignals: { type: 'jsonb' },

    compensationScore: { type: 'decimal', precision: 5, scale: 2 },
    engagementScore: { type: 'decimal', precision: 5, scale: 2 },
    performanceScore: { type: 'decimal', precision: 5, scale: 2 },
    managerScore: { type: 'decimal', precision: 5, scale: 2 },
    careerGrowthScore: { type: 'decimal', precision: 5, scale: 2 },
    wellbeingScore: { type: 'decimal', precision: 5, scale: 2 },
    recognitionScore: { type: 'decimal', precision: 5, scale: 2 },
    tenureFitScore: { type: 'decimal', precision: 5, scale: 2 },

    selfReportedFlightRisk: {
      type: 'enum',
      enumName: 'hr_emp_retention_self_risk_enum',
      enum: ['none', 'low', 'medium', 'high', 'imminent', 'unknown'],
    },
    managerReportedFlightRisk: {
      type: 'enum',
      enumName: 'hr_emp_retention_mgr_risk_enum',
      enum: ['none', 'low', 'medium', 'high', 'imminent', 'unknown'],
    },

    isHipo: { type: 'boolean', default: false },
    isCriticalSkillHolder: { type: 'boolean', default: false },
    isLeadershipReady: { type: 'boolean', default: false },
    regrettableLossExpected: { type: 'boolean', default: false },
    successionExposureLevel: {
      type: 'enum',
      enumName: 'hr_emp_retention_succession_exposure_enum',
      enum: ['none', 'low', 'medium', 'high', 'critical'],
      default: 'none',
    },

    recommendedActions: { type: 'jsonb' },
    suggestedRetentionLevers: { type: 'jsonb' },

    triggerReason: { type: 'string', length: 200 },
    computationVersion: { type: 'string', length: 30 },
    isLatest: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'asOfDate'] },
    { columns: ['managerEmployeeId'] },
    { columns: ['departmentId'] },
    { columns: ['band'] },
    { columns: ['isLatest'] },
    { columns: ['regrettableLossExpected'] },
  ]

  /**
   * Recompute the retention score for one employee. Walks the active
   * `hr_retention_risk_signals` catalog, evaluates each, accumulates
   * weighted impact, classifies into a band, fires alerts when the
   * band worsens.
   *
   * Stays defensive — missing models in early-load contexts are
   * tolerated.
   */
  static async recompute(opts: { employeeId: string; reason?: string }): Promise<any> {
    try {
      const Model = ModelRegistry.getAllModels().get('hr_employee_retention_scores') as any
      const SignalModel = ModelRegistry.getAllModels().get('hr_retention_risk_signals') as any
      const EmployeeModel = ModelRegistry.getAllModels().get('hr_employees') as any
      const AlertModel = ModelRegistry.getAllModels().get('hr_retention_alerts') as any
      if (!Model || !EmployeeModel) return null

      const employee = await (EmployeeModel as any).findById(opts.employeeId)
      if (!employee || employee.state === 'terminated') return null

      const signals: any[] = SignalModel
        ? await SignalModel.findAll({ where: { isActive: true }, limit: 200 })
        : []

      const { evaluateSignalsForEmployee } = await import('../services/RetentionSignalEvaluator.js')
      const evalResult = await evaluateSignalsForEmployee({
        employeeId: opts.employeeId,
        employee,
        signals,
      })
      const triggered = evalResult.triggered
      const weightedImpact = evalResult.weightedImpact
      const totalWeight = evalResult.totalWeight

      const previousList: any[] = await Model.findAll({
        where: { employeeId: opts.employeeId, isLatest: true },
        limit: 1,
      })
      const previous = previousList[0]
      if (previous) {
        await Model.update(previous.id, { isLatest: false })
      }

      const overall = totalWeight > 0
        ? Math.max(0, Math.min(100, 75 + (weightedImpact / totalWeight) * 25))
        : null

      let band: any = 'insufficient_data'
      if (overall != null) {
        if (overall >= 80) band = 'retention_strong'
        else if (overall >= 65) band = 'low_risk'
        else if (overall >= 50) band = 'medium_risk'
        else if (overall >= 30) band = 'high_risk'
        else band = 'imminent_risk'
      }

      const row = await Model.create({
        employeeId: opts.employeeId,
        managerEmployeeId: employee.managerId,
        departmentId: employee.departmentId,
        companyId: employee.companyId,
        asOfDate: new Date(),
        overallScore: overall,
        band,
        bandPrevious: previous?.band,
        trendDelta: previous?.overallScore != null && overall != null ? overall - Number(previous.overallScore) : null,
        triggeredSignals: triggered,
        triggeredSignalCount: triggered.length,
        topContributingSignals: triggered.slice(0, 5),
        triggerReason: opts.reason,
        computationVersion: '1.0',
        isLatest: true,
      })

      if (AlertModel && previous?.band && previous.band !== band) {
        const worsened = ['imminent_risk', 'high_risk'].includes(band) && !['imminent_risk', 'high_risk'].includes(previous.band)
        if (worsened) {
          try {
            await AlertModel.create({
              employeeId: opts.employeeId,
              managerEmployeeId: employee.managerId,
              scoreId: row.id,
              alertKind: 'band_worsened',
              currentBand: band,
              previousBand: previous.band,
              severity: band === 'imminent_risk' ? 'critical' : 'high',
              triggerReason: opts.reason || 'auto_recompute',
              state: 'open',
            })
          } catch {}
        }
      }

      eventBus.emit('retention_score:recomputed', { id: row.id, employeeId: opts.employeeId, band, overall })
      return row
    } catch (e: any) {
      logger.warn(`[hrms.retention] recompute failed: ${e?.message}`)
      return null
    }
  }
}
