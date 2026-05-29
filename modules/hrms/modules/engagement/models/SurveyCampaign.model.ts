import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Survey campaign — one instance of running a template against a
 * defined audience. Owns the launch + close dates, the reminder
 * cadence, and the rolled-up response statistics. Per-respondent
 * answers live in `hr_survey_responses`.
 */
@Model({
  tableName: 'hr_survey_campaigns',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SurveyCampaign extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    templateId: { type: 'uuid', required: true, reference: { table: 'hr_survey_templates', field: 'id', onDelete: 'CASCADE' } },
    ownerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    audienceRule: { type: 'jsonb' },
    audienceDepartmentIds: { type: 'jsonb' },
    audienceLocationCodes: { type: 'jsonb' },
    audienceEmployeeIds: { type: 'jsonb' },
    audienceFilterDescription: { type: 'string', length: 300 },

    launchAt: { type: 'datetime' },
    closeAt: { type: 'datetime' },
    actualLaunchAt: { type: 'datetime' },
    actualCloseAt: { type: 'datetime' },
    remindAfterDays: { type: 'integer', default: 3 },
    remindAfterDaysFinal: { type: 'integer', default: 6 },

    invitedCount: { type: 'integer', default: 0 },
    startedCount: { type: 'integer', default: 0 },
    submittedCount: { type: 'integer', default: 0 },
    responseRate: { type: 'decimal', precision: 5, scale: 2, default: '0' },
    averageDurationSeconds: { type: 'integer' },

    overallScore: { type: 'decimal', precision: 5, scale: 2 },
    enpsScore: { type: 'integer' },
    promoterCount: { type: 'integer' },
    passiveCount: { type: 'integer' },
    detractorCount: { type: 'integer' },
    driverScores: { type: 'jsonb' },

    shareAggregateAt: { type: 'datetime' },
    benchmarkDelta: { type: 'decimal', precision: 6, scale: 2 },
    previousCampaignId: { type: 'uuid', reference: { table: 'hr_survey_campaigns', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_survey_campaign_state_enum',
      enum: ['draft', 'scheduled', 'live', 'closed', 'analysing', 'shared', 'archived', 'cancelled'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['templateId'] },
    { columns: ['state'] },
    { columns: ['launchAt', 'closeAt'] },
  ]

  static async actionLaunch(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || !['draft', 'scheduled'].includes(c.state)) continue
      await (this as any).update(id, { state: 'live', actualLaunchAt: new Date() })
      eventBus.emit('survey_campaign:launched', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} campaign(s) launched`, type: 'info' as const }
  }

  static async actionClose(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'closed') continue
      await (this as any).update(id, { state: 'closed', actualCloseAt: new Date() })
      eventBus.emit('survey_campaign:closed', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} campaign(s) closed`, type: 'success' as const }
  }

  static async actionShareResults(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'shared') continue
      await (this as any).update(id, { state: 'shared', shareAggregateAt: new Date() })
      eventBus.emit('survey_campaign:shared', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} result(s) shared`, type: 'success' as const }
  }
}
