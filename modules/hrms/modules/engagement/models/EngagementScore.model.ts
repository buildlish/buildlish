import { BaseModel, Model, ModelRegistry, logger } from '@buildlish/core'

/**
 * Engagement score — rolling per-employee + per-team composite score
 * derived from survey responses. Stored append-only (one row per
 * `recompute` call) so the trend is queryable for the retention
 * module and the manager dashboard.
 *
 * Score band convention (from PDF): 80+ = highly engaged, 65-80 =
 * engaged, 50-65 = neutral, 35-50 = at-risk, <35 = disengaged.
 */
@Model({
  tableName: 'hr_engagement_scores',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class EngagementScore extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    teamManagerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    scope: {
      type: 'enum',
      enumName: 'hr_engagement_score_scope_enum',
      enum: ['individual', 'team', 'department', 'location', 'company'],
      default: 'individual',
      required: true,
    },
    periodStart: { type: 'date' },
    periodEnd: { type: 'date' },
    sampleSize: { type: 'integer' },

    overallScore: { type: 'decimal', precision: 5, scale: 2 },
    band: {
      type: 'enum',
      enumName: 'hr_engagement_score_band_enum',
      enum: ['highly_engaged', 'engaged', 'neutral', 'at_risk', 'disengaged', 'too_few_responses'],
    },
    enpsScore: { type: 'integer' },
    promoterCount: { type: 'integer' },
    passiveCount: { type: 'integer' },
    detractorCount: { type: 'integer' },

    leadershipScore: { type: 'decimal', precision: 5, scale: 2 },
    recognitionScore: { type: 'decimal', precision: 5, scale: 2 },
    growthScore: { type: 'decimal', precision: 5, scale: 2 },
    autonomyScore: { type: 'decimal', precision: 5, scale: 2 },
    purposeScore: { type: 'decimal', precision: 5, scale: 2 },
    wellbeingScore: { type: 'decimal', precision: 5, scale: 2 },
    inclusionScore: { type: 'decimal', precision: 5, scale: 2 },
    communicationScore: { type: 'decimal', precision: 5, scale: 2 },

    trendDelta: { type: 'decimal', precision: 6, scale: 2 },
    previousScore: { type: 'decimal', precision: 5, scale: 2 },
    sourceCampaignIds: { type: 'jsonb' },

    riskFlags: { type: 'jsonb' },
    isLatest: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'createdAt'] },
    { columns: ['scope', 'periodEnd'] },
    { columns: ['teamManagerId'] },
    { columns: ['band'] },
  ]

  /**
   * Recompute the engagement score for a (scope, target) pair. Pulls
   * the most recent survey responses, averages by driver, classifies
   * into a band, and appends a new row. Idempotent: posts a new
   * snapshot rather than mutating a previous one.
   */
  static async recompute(opts: {
    employeeId?: string | null
    teamManagerId?: string | null
    departmentId?: string | null
    companyId?: string | null
    scope?: 'individual' | 'team' | 'department' | 'location' | 'company'
    campaignId?: string
    windowDays?: number
  }): Promise<any> {
    try {
      const scope = opts.scope || (opts.employeeId ? 'individual' : opts.teamManagerId ? 'team' : opts.departmentId ? 'department' : 'company')
      const ResponseModel = ModelRegistry.getAllModels().get('hr_survey_responses') as any
      if (!ResponseModel) return null

      const where: any = { state: 'submitted' }
      if (opts.employeeId) where.employeeId = opts.employeeId
      if (opts.teamManagerId) where.managerId = opts.teamManagerId
      if (opts.departmentId) where.departmentId = opts.departmentId
      if (opts.campaignId) where.campaignId = opts.campaignId

      const responses: any[] = await ResponseModel.findAll({
        where,
        orderBy: { submittedAt: 'desc' },
        limit: 200,
      })
      if (responses.length === 0) return null

      const avg = (k: string) => {
        const xs = responses.map((r: any) => r.driverScores?.[k]).filter((v: any) => typeof v === 'number')
        if (xs.length === 0) return null
        return xs.reduce((a, b) => a + b, 0) / xs.length
      }

      const overallList = responses.map(r => r.overallScore).filter((v: any) => typeof v === 'number')
      const overall = overallList.length ? overallList.reduce((a, b) => a + b, 0) / overallList.length : null

      const promoter = responses.filter(r => r.enpsCategory === 'promoter').length
      const passive = responses.filter(r => r.enpsCategory === 'passive').length
      const detractor = responses.filter(r => r.enpsCategory === 'detractor').length
      const enpsScore = responses.length > 0
        ? Math.round(((promoter - detractor) / responses.length) * 100)
        : null

      let band: any = 'too_few_responses'
      if (responses.length >= 3 && overall != null) {
        if (overall >= 80) band = 'highly_engaged'
        else if (overall >= 65) band = 'engaged'
        else if (overall >= 50) band = 'neutral'
        else if (overall >= 35) band = 'at_risk'
        else band = 'disengaged'
      }

      const Model = ModelRegistry.getAllModels().get('hr_engagement_scores') as any
      const row = await Model.create({
        employeeId: opts.employeeId,
        teamManagerId: opts.teamManagerId,
        departmentId: opts.departmentId,
        companyId: opts.companyId,
        scope,
        periodStart: null,
        periodEnd: new Date(),
        sampleSize: responses.length,
        overallScore: overall,
        band,
        enpsScore,
        promoterCount: promoter,
        passiveCount: passive,
        detractorCount: detractor,
        leadershipScore: avg('leadership'),
        recognitionScore: avg('recognition'),
        growthScore: avg('growth'),
        autonomyScore: avg('autonomy'),
        purposeScore: avg('purpose'),
        wellbeingScore: avg('wellbeing'),
        inclusionScore: avg('inclusion'),
        communicationScore: avg('communication'),
        sourceCampaignIds: Array.from(new Set(responses.map(r => r.campaignId))),
        isLatest: true,
      })
      return row
    } catch (e: any) {
      logger.warn(`[hrms.engagement] EngagementScore.recompute failed: ${e?.message}`)
      return null
    }
  }
}
