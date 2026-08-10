import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * GdprBreachLog — personal-data-breach record. Drives the 72-hour
 * notification clock under GDPR Article 33 and equivalent rules.
 * Captures discovery, containment, affected-subject count, regulator
 * notifications, subject notifications, and post-mortem actions.
 */
@Model({ tableName: 'gdpr_breach_logs', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class GdprBreachLog extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    title: { type: 'string', required: true, length: 300 },
    summary: { type: 'text' },
    breachKind: {
      type: 'enum', enumName: 'gdpr_breach_kind_enum',
      enum: ['confidentiality_unauthorised_access', 'confidentiality_unauthorised_disclosure', 'integrity_alteration', 'integrity_corruption', 'availability_loss', 'availability_destruction', 'misdirected_communication', 'lost_device', 'stolen_device', 'phishing_account_takeover', 'insider_misuse', 'ransomware', 'sql_injection', 'supply_chain_breach', 'cloud_misconfiguration', 'paper_records_lost', 'other'],
      required: true, default: 'confidentiality_unauthorised_access',
    },
    severity: {
      type: 'enum', enumName: 'gdpr_breach_severity_enum',
      enum: ['low', 'medium', 'high', 'critical'],
      required: true, default: 'medium',
    },
    state: {
      type: 'enum', enumName: 'gdpr_breach_state_enum',
      enum: ['suspected', 'investigating', 'contained', 'subjects_being_notified', 'authority_being_notified', 'monitoring', 'closed', 'reopened'],
      required: true, default: 'suspected',
    },
    occurredAt: { type: 'datetime' },
    discoveredAt: { type: 'datetime', required: true, default: 'NOW()' },
    containedAt: { type: 'datetime' },
    notifyAuthorityDeadlineAt: { type: 'datetime' },
    authorityNotifiedAt: { type: 'datetime' },
    authorityCaseNumber: { type: 'string', length: 200 },
    subjectsNotifiedAt: { type: 'datetime' },
    discoveredByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    leadInvestigatorUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    dpoNotifiedUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    estimatedAffectedSubjectsCount: { type: 'integer' },
    confirmedAffectedSubjectsCount: { type: 'integer' },
    affectedSubjectCategoriesJson: { type: 'jsonb' },
    affectedDataCategoriesJson: { type: 'jsonb' },
    rootCauseSummary: { type: 'text' },
    affectedSystemsJson: { type: 'jsonb' },
    relatedDataMapEntryIdsJson: { type: 'jsonb' },
    involvedProcessorIdsJson: { type: 'jsonb' },
    containmentActionsJson: { type: 'jsonb' },
    remediationActionsJson: { type: 'jsonb' },
    notificationChannel: { type: 'string', length: 200 },
    notificationTextSnapshot: { type: 'text' },
    riskAssessmentSummary: { type: 'text' },
    regulatoryFrameworksJson: { type: 'jsonb' },
    notifiableUnderArticle33: { type: 'boolean' },
    notifiableToSubjectsUnderArticle34: { type: 'boolean' },
    helpdeskTicketId: { type: 'uuid', reference: { table: 'helpdesk_tickets', field: 'id', onDelete: 'SET NULL' } },
    postMortemDocumentUrl: { type: 'string', length: 1000 },
    closedAt: { type: 'datetime' },
    closedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    isPubliclyDisclosed: { type: 'boolean', default: false },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state', 'severity'] },
    { columns: ['discoveredAt'] },
    { columns: ['notifyAuthorityDeadlineAt'] },
  ]

  static async actionContain(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'contained', containedAt: now })
      eventBus.emit('gdpr:breach_contained', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} breach(es) contained`, type: 'success' as const }
  }

  static async actionNotifyAuthority(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { authorityNotifiedAt: now, state: 'authority_being_notified' })
      eventBus.emit('gdpr:breach_authority_notified', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} authority notification(s) sent`, type: 'info' as const }
  }
}
