import { BaseModel, Model } from '@buildlish/core'

/**
 * GdprConsentRecord — unified consent ledger spanning every purpose
 * the platform asks consent for: marketing email, marketing SMS, cookie
 * categories, biometric processing, data export to partners, AI
 * training opt-in, sensitive-data processing. Each row is an
 * append-only "given" or "withdrawn" event so we can prove what was
 * consented to at any past timestamp.
 *
 * Marketing-specific consent also lands in `marketing_consent_logs`;
 * this table is the cross-domain superset used by the privacy team.
 */
@Model({ tableName: 'gdpr_consent_records', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class GdprConsentRecord extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    subjectContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'CASCADE' } },
    subjectEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    subjectUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },
    subjectEmail: { type: 'string', length: 300 },
    subjectPhone: { type: 'string', length: 50 },
    subjectVisitorId: { type: 'uuid', reference: { table: 'lc_visitors', field: 'id', onDelete: 'SET NULL' } },
    purpose: {
      type: 'enum', enumName: 'gdpr_consent_purpose_enum',
      enum: ['marketing_email', 'marketing_sms', 'marketing_whatsapp', 'marketing_push', 'cookies_strictly_necessary', 'cookies_functional', 'cookies_analytics', 'cookies_advertising', 'profiling_personalisation', 'automated_decisioning', 'biometric_processing', 'health_data_processing', 'minor_account_parental', 'sensitive_data_special_category', 'cross_border_transfer', 'ai_model_training', 'voice_recording', 'video_recording', 'photo_publishing', 'background_check', 'reference_check', 'data_export_to_partner', 'electronic_signature_records', 'session_recording', 'live_chat_transcripts', 'other'],
      required: true, default: 'marketing_email',
    },
    consentAction: {
      type: 'enum', enumName: 'gdpr_consent_action_enum',
      enum: ['granted', 'withdrawn', 'updated_preferences', 'expired_by_policy', 'auto_renewed', 'rejected'],
      required: true, default: 'granted',
    },
    occurredAt: { type: 'datetime', required: true, default: 'NOW()' },
    captureMethod: {
      type: 'enum', enumName: 'gdpr_consent_capture_method_enum',
      enum: ['signup_checkbox', 'preference_centre', 'cookie_banner', 'in_person_form', 'verbal_recorded', 'email_double_opt_in', 'sms_opt_in_keyword', 'whatsapp_opt_in', 'tickbox_unbundled', 'admin_on_behalf', 'api', 'imported_legacy', 'parental_proxy'],
      default: 'signup_checkbox',
    },
    captureSourceUrl: { type: 'string', length: 1000 },
    consentTextShownVersion: { type: 'string', length: 60 },
    consentTextSnapshot: { type: 'text' },
    capturedScreenshotUrl: { type: 'string', length: 1000 },
    expiresAt: { type: 'datetime' },
    ipAddress: { type: 'string', length: 64 },
    userAgent: { type: 'string', length: 500 },
    deviceFingerprint: { type: 'string', length: 200 },
    geolocationCountry: { type: 'string', length: 2 },
    locale: { type: 'string', length: 10 },
    isMinor: { type: 'boolean', default: false },
    parentalConsentRecordId: { type: 'uuid', reference: { table: 'gdpr_consent_records', field: 'id', onDelete: 'SET NULL' } },
    relatedDataMapEntryId: { type: 'uuid', reference: { table: 'gdpr_data_map_entries', field: 'id', onDelete: 'SET NULL' } },
    notes: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['subjectContactId', 'purpose', 'occurredAt'] },
    { columns: ['subjectEmail', 'purpose', 'occurredAt'] },
    { columns: ['subjectPhone', 'purpose', 'occurredAt'] },
    { columns: ['purpose', 'consentAction', 'occurredAt'] },
    { columns: ['expiresAt'] },
  ]
}
