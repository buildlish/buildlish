import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Recognition award — formal organisational award (Employee of the
 * Month, Innovation Award, Sales MVP, Living-our-Values award).
 * Distinct from `Kudos` (peer-to-peer informal) and from `Bonus`
 * (compensation event). One row per nomination + winner.
 */
@Model({
  tableName: 'hr_recognition_awards',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RecognitionAward extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    awardKind: {
      type: 'enum',
      enumName: 'hr_recognition_award_kind_enum',
      enum: ['employee_of_month', 'employee_of_quarter', 'employee_of_year', 'mvp', 'innovation', 'customer_excellence', 'sales_achievement', 'living_values', 'long_service', 'safety', 'sustainability', 'team_award', 'spot_award', 'newcomer', 'leadership', 'other'],
      required: true,
    },

    periodStart: { type: 'date' },
    periodEnd: { type: 'date' },
    cycleId: { type: 'uuid', reference: { table: 'hr_performance_cycles', field: 'id', onDelete: 'SET NULL' } },

    nominationOpen: { type: 'boolean', default: false },
    nominationDeadline: { type: 'date' },
    nominationCriteria: { type: 'text' },
    eligibilityRule: { type: 'text' },

    winnerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    winnerTeamIds: { type: 'jsonb' },
    nominationCount: { type: 'integer', default: 0 },
    finalistEmployeeIds: { type: 'jsonb' },

    monetaryAmount: { type: 'decimal', precision: 18, scale: 2 },
    monetaryPoints: { type: 'integer' },
    currencyCode: { type: 'string', length: 10 },
    bonusId: { type: 'uuid', reference: { table: 'hr_bonuses', field: 'id', onDelete: 'SET NULL' } },
    nonMonetaryReward: { type: 'string', length: 300 },
    trophyImageUrl: { type: 'string', length: 500 },

    announcedAt: { type: 'datetime' },
    publicAnnouncementMessage: { type: 'text' },
    documentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_recognition_award_state_enum',
      enum: ['draft', 'nominations_open', 'jury_review', 'announced', 'paid', 'closed', 'cancelled'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['awardKind'] },
    { columns: ['state'] },
    { columns: ['winnerEmployeeId'] },
  ]

  static async actionAnnounce(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'announced') continue
      await (this as any).update(id, { state: 'announced', announcedAt: new Date() })
      eventBus.emit('recognition_award:announced', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} award(s) announced`, type: 'success' as const }
  }
}
