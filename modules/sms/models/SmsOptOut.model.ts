import { BaseModel, Model } from '@buildlish/core'

/**
 * SmsOptOut — opt-out / do-not-message registry. Honours STOP / UNSUB
 * keywords and explicit preference-centre choices. Scoped per channel
 * and per purpose (a contact can stop marketing but keep two-factor).
 * Mirrors into `gdpr_consent_records` so the consent ledger stays
 * unified.
 */
@Model({ tableName: 'sms_opt_outs', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class SmsOptOut extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    phoneNumber: { type: 'string', required: true, length: 60 },
    countryCode: { type: 'string', length: 2 },
    channelKind: {
      type: 'enum', enumName: 'sms_opt_out_channel_kind_enum',
      enum: ['sms', 'mms', 'whatsapp', 'rcs', 'voice', 'all_channels'],
      required: true, default: 'all_channels',
    },
    scopePurpose: {
      type: 'enum', enumName: 'sms_opt_out_scope_purpose_enum',
      enum: ['everything', 'marketing_only', 'transactional_only', 'reminders_only', 'two_factor_auth_only', 'specific_topic'],
      default: 'marketing_only',
    },
    specificTopicCode: { type: 'string', length: 100 },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    sourceKind: {
      type: 'enum', enumName: 'sms_opt_out_source_kind_enum',
      enum: ['stop_keyword_inbound', 'preference_centre', 'website_form', 'admin_manual', 'regulatory_dnc_list', 'carrier_complaint', 'spam_report', 'imported_legacy', 'api'],
      required: true, default: 'stop_keyword_inbound',
    },
    sourceMessageId: { type: 'uuid', reference: { table: 'sms_messages', field: 'id', onDelete: 'SET NULL' } },
    sourceKeyword: { type: 'string', length: 60 },
    occurredAt: { type: 'datetime', required: true, default: 'NOW()' },
    state: {
      type: 'enum', enumName: 'sms_opt_out_state_enum',
      enum: ['active', 're_opted_in', 'expired_by_policy', 'cancelled_in_error'],
      required: true, default: 'active',
    },
    reOptedInAt: { type: 'datetime' },
    reOptInSourceKind: { type: 'string', length: 60 },
    notes: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['phoneNumber', 'channelKind', 'scopePurpose'] },
    { columns: ['contactId'] },
    { columns: ['state', 'occurredAt'] },
  ]
}
