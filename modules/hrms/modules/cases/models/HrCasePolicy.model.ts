import { BaseModel, Model } from '@buildlish/core'

/**
 * HrCasePolicy — org-wide rules for how HR cases are triaged, routed,
 * and escalated. Consumed by the AI triage skill.
 */
@Model({
  tableName: 'hr_case_policies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Rules governing HR case triage, routing, SLA, and auto-reply behaviour.',
    module: 'hrms.cases',
    nameField: 'name',
    summaryFields: ['name', 'branchId', 'autoReplyThreshold', 'autoAssignEnabled', 'isCompanyDefault'],
  },
})
export class HrCasePolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'CASCADE' } },
    isCompanyDefault: { type: 'boolean', default: false },

    autoAssignEnabled: { type: 'boolean', default: true },
    autoReplyEnabled: { type: 'boolean', default: false },
    autoReplyThreshold: { type: 'decimal', precision: 4, scale: 3, default: 0.85 },
    autoCloseAfterResolvedDays: { type: 'integer', default: 7 },
    autoCloseAfterAwaitingReporterDays: { type: 'integer', default: 14 },

    escalateOnSlaBreachHoursBefore: { type: 'integer', default: 4 },
    escalateSeverityHigh: { type: 'boolean', default: true },
    escalateSeverityCritical: { type: 'boolean', default: true },

    reminderCadenceHours: { type: 'integer', default: 24 },
    reminderMaxCount: { type: 'integer', default: 5 },

    // Confidentiality
    hideAnonymousReporterName: { type: 'boolean', default: true },
    allowAnonymousReplyChannel: { type: 'boolean', default: true },
    encryptedAttachments: { type: 'boolean', default: true },

    // Knowledge base grounding
    requireKbCitationForAutoReply: { type: 'boolean', default: true },
    minSimilarPastCasesForAutoReply: { type: 'integer', default: 3 },

    // Sentiment routing
    routeDistressedToHumanImmediately: { type: 'boolean', default: true },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['branchId'] },
    { columns: ['isCompanyDefault'] },
  ]
}
