import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * GdprDataSubjectRequest — one DSAR / right-of-the-subject ticket. Open
 * lifecycle from intake → identity verification → fulfilment within
 * statutory deadline. Generates the export bundle / deletion job /
 * rectification PR. Carries a clock against the regulator's deadline
 * (30 days GDPR, 45 days CCPA, 45 days India DPDP, etc.).
 */
@Model({ tableName: 'gdpr_data_subject_requests', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class GdprDataSubjectRequest extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    requestKind: {
      type: 'enum', enumName: 'gdpr_dsar_kind_enum',
      enum: ['access_copy', 'data_portability', 'erasure', 'rectification', 'restriction', 'objection', 'withdraw_consent', 'opt_out_of_sale', 'opt_out_of_automated_decisioning', 'limit_use_of_sensitive_info', 'do_not_track', 'no_longer_a_customer', 'minor_account', 'deceased_account'],
      required: true, default: 'access_copy',
    },
    regulatoryFramework: {
      type: 'enum', enumName: 'gdpr_dsar_framework_enum',
      enum: ['gdpr_eu', 'uk_gdpr', 'ccpa_california', 'cpra_california', 'pdpl_ksa', 'pdpl_uae', 'india_dpdp', 'pipeda_canada', 'lgpd_brazil', 'pdpa_singapore', 'app_australia', 'popia_south_africa', 'other'],
      required: true, default: 'gdpr_eu',
    },
    requesterFullName: { type: 'string', required: true, length: 200 },
    requesterEmail: { type: 'string', required: true, length: 300 },
    requesterPhone: { type: 'string', length: 50 },
    requesterCountry: { type: 'string', length: 2 },
    requesterContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    requesterEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    requesterUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    intakeChannel: {
      type: 'enum', enumName: 'gdpr_dsar_intake_channel_enum',
      enum: ['privacy_portal', 'email', 'postal_letter', 'phone', 'in_person', 'helpdesk_ticket', 'data_protection_authority', 'agent_authorised', 'api'],
      default: 'privacy_portal',
    },
    intakeAt: { type: 'datetime', required: true, default: 'NOW()' },
    statutoryDeadlineAt: { type: 'datetime', required: true },
    identityVerificationKind: {
      type: 'enum', enumName: 'gdpr_dsar_identity_verification_kind_enum',
      enum: ['none_required', 'email_link', 'sms_otp', 'photo_id', 'two_factor', 'in_person', 'notarised', 'agent_authorisation'],
      default: 'email_link',
    },
    identityVerifiedAt: { type: 'datetime' },
    state: {
      type: 'enum', enumName: 'gdpr_dsar_state_enum',
      enum: ['received', 'identity_verification_pending', 'identity_verified', 'in_progress', 'awaiting_subject_clarification', 'data_collected', 'reviewed_legal', 'partially_fulfilled', 'fulfilled', 'partially_rejected', 'rejected', 'extended_under_complexity', 'escalated_to_dpa', 'closed'],
      required: true, default: 'received',
    },
    assignedUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    assignedDpoUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    scopeDescription: { type: 'text' },
    scopeRecordTypesJson: { type: 'jsonb' },
    extensionGrantedAt: { type: 'datetime' },
    extensionReason: { type: 'string', length: 500 },
    rejectionReason: { type: 'string', length: 500 },
    rejectionGrounds: {
      type: 'enum', enumName: 'gdpr_dsar_rejection_grounds_enum',
      enum: ['identity_not_verified', 'request_manifestly_unfounded', 'request_excessive', 'legal_obligation_to_retain', 'public_interest', 'freedom_of_expression', 'public_health_research', 'pending_litigation', 'third_party_rights', 'other'],
    },
    exportBundleUrl: { type: 'string', length: 1000 },
    exportBundleExpiresAt: { type: 'datetime' },
    deletionJobId: { type: 'uuid' },
    fulfilledAt: { type: 'datetime' },
    fulfilledByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    closedAt: { type: 'datetime' },
    helpdeskTicketId: { type: 'uuid', reference: { table: 'helpdesk_tickets', field: 'id', onDelete: 'SET NULL' } },
    legalNotes: { type: 'text' },
    publicCommunicationSent: { type: 'boolean', default: false },
    publicResponseText: { type: 'text' },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['requesterEmail'] },
    { columns: ['state', 'statutoryDeadlineAt'] },
    { columns: ['regulatoryFramework', 'state'] },
    { columns: ['assignedUserId', 'state'] },
  ]

  static async actionVerifyIdentity(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'identity_verified', identityVerifiedAt: now })
      eventBus.emit('gdpr:dsar_identity_verified', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} DSAR(s) verified`, type: 'success' as const }
  }

  static async actionFulfill(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'fulfilled', fulfilledAt: now })
      eventBus.emit('gdpr:dsar_fulfilled', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} DSAR(s) fulfilled`, type: 'success' as const }
  }

  static async actionReject(ids: string[], reason?: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'rejected', closedAt: now, rejectionReason: reason })
      eventBus.emit('gdpr:dsar_rejected', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} DSAR(s) rejected`, type: 'warning' as const }
  }
}
