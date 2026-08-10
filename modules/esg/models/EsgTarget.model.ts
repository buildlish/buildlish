import { BaseModel, Model } from '@buildlish/core'

/**
 * EsgTarget — a measurable ESG goal with a baseline and a target year
 * (e.g. "-42% Scope 1+2 by 2030 vs 2021 baseline"). Tracks current
 * progress and whether the target is science-based (SBTi-aligned).
 */
@Model({
  tableName: 'esg_targets',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false,
})
export class EsgTarget extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true },
    pillar: {
      type: 'enum',
      enumName: 'esg_target_pillar_enum',
      enum: ['environmental', 'social', 'governance'],
      required: true,
    },
    indicatorId: { type: 'uuid', ref: 'esg_indicators', onDelete: 'SET NULL' },
    description: { type: 'text' },
    baselineYear: { type: 'integer' },
    baselineValue: { type: 'decimal', precision: 18, scale: 4 },
    targetYear: { type: 'integer' },
    targetValue: { type: 'decimal', precision: 18, scale: 4 },
    currentValue: { type: 'decimal', precision: 18, scale: 4 },
    unit: { type: 'string' },
    progressPercent: { type: 'decimal', precision: 6, scale: 2, default: 0 },
    status: {
      type: 'enum',
      enumName: 'esg_target_status_enum',
      enum: ['not_started', 'on_track', 'at_risk', 'off_track', 'achieved'],
      default: 'not_started',
    },
    isScienceBased: { type: 'boolean', default: false },
    ownerId: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['pillar'] },
    { columns: ['status'] },
    { columns: ['indicatorId'] },
    { columns: ['companyId'] },
  ]

  static relations = {
    indicator: { type: 'belongsTo', model: 'EsgIndicator', foreignKey: 'indicatorId' },
    owner: { type: 'belongsTo', model: 'User', foreignKey: 'ownerId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    initiatives: { type: 'hasMany', model: 'EsgInitiative', foreignKey: 'targetId' },
  }

  static actions = {
    refresh_progress: { label: 'Refresh Progress', method: 'refresh_progress', multi: true },
  }

  /** progress% = (baseline − current) / (baseline − target) × 100,
   *  clamped to [0,100]. Works for reduction targets; harmless no-op
   *  when the denominator is zero or inputs are missing. */
  static async refresh_progress(ids: string[]): Promise<{ message: string }> {
    let updated = 0
    for (const id of ids) {
      const t: any = await this.findById(id)
      if (!t) continue
      const base = Number(t.baselineValue)
      const target = Number(t.targetValue)
      const current = Number(t.currentValue)
      if ([base, target, current].some(isNaN) || base === target) continue
      let pct = ((base - current) / (base - target)) * 100
      pct = Math.max(0, Math.min(100, pct))
      const status = pct >= 100 ? 'achieved' : pct >= 75 ? 'on_track' : pct >= 40 ? 'at_risk' : 'off_track'
      await this.update(id, { progressPercent: Number(pct.toFixed(2)), status })
      updated++
    }
    return { message: `Refreshed progress for ${updated} target(s)` }
  }
}
