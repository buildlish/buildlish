import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Announcement — top-of-feed company broadcast (CEO message, policy
 * update, milestone celebration, anniversary spotlight, welcome new
 * hire). Powers the "Connections" / "company news" experience that
 * Viva and HiBob front-page.
 */
@Model({
  tableName: 'hr_announcements',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Announcement extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    title: { type: 'string', required: true, length: 300 },
    summary: { type: 'string', length: 500 },
    body: { type: 'text' },
    bannerImageUrl: { type: 'string', length: 500 },
    iconUrl: { type: 'string', length: 500 },

    announcementKind: {
      type: 'enum',
      enumName: 'hr_announcement_kind_enum',
      enum: ['policy_update', 'company_news', 'leadership_message', 'new_hire_welcome', 'milestone_celebration', 'work_anniversary', 'recognition', 'event_invite', 'survey_invite', 'training_invite', 'benefit_update', 'crisis_communication', 'general', 'other'],
      default: 'general',
    },

    authoredByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    publishedAt: { type: 'datetime' },
    expiresAt: { type: 'datetime' },
    pinUntil: { type: 'datetime' },
    sequence: { type: 'integer', default: 10 },

    audienceRule: { type: 'jsonb' },
    audienceCompanyIds: { type: 'jsonb' },
    audienceDepartmentIds: { type: 'jsonb' },
    audienceLocationCodes: { type: 'jsonb' },
    audienceGradeIds: { type: 'jsonb' },
    audienceEmployeeIds: { type: 'jsonb' },
    notifyChannels: { type: 'jsonb' },

    allowReactions: { type: 'boolean', default: true },
    allowComments: { type: 'boolean', default: true },
    requireAcknowledgement: { type: 'boolean', default: false },
    isCriticalCommunication: { type: 'boolean', default: false },

    viewCount: { type: 'integer', default: 0 },
    reactionCount: { type: 'integer', default: 0 },
    commentCount: { type: 'integer', default: 0 },
    acknowledgementCount: { type: 'integer', default: 0 },
    acknowledgementRequiredCount: { type: 'integer', default: 0 },

    documentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    eventId: { type: 'uuid' },
    surveyCampaignId: { type: 'uuid', reference: { table: 'hr_survey_campaigns', field: 'id', onDelete: 'SET NULL' } },
    recognitionAwardId: { type: 'uuid', reference: { table: 'hr_recognition_awards', field: 'id', onDelete: 'SET NULL' } },
    relatedTable: { type: 'string', length: 100 },
    relatedId: { type: 'uuid' },

    state: {
      type: 'enum',
      enumName: 'hr_announcement_state_enum',
      enum: ['draft', 'scheduled', 'published', 'expired', 'archived', 'retracted'],
      default: 'draft',
      required: true,
    },
    tags: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['publishedAt'] },
    { columns: ['state'] },
    { columns: ['announcementKind'] },
  ]

  static async actionPublish(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'published') continue
      await (this as any).update(id, { state: 'published', publishedAt: a.publishedAt || new Date() })
      eventBus.emit('announcement:published', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} announcement(s) published`, type: 'success' as const }
  }

  static async actionRetract(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'retracted') continue
      await (this as any).update(id, { state: 'retracted' })
      eventBus.emit('announcement:retracted', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} announcement(s) retracted`, type: 'warning' as const }
  }
}
