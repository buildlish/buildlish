import { BaseModel, Model } from '@buildlish/core'

/**
 * SmsNumber — a phone number / sender ID / short-code we own (or rent
 * from a provider). Each one is the *from* address for outbound
 * messages and the inbound landing point. Carries country, capability
 * matrix, ownership cost, compliance status (10DLC US, sender-ID KSA),
 * and the routing scope (which dept/campaign uses it).
 */
@Model({ tableName: 'sms_numbers', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class SmsNumber extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    providerId: { type: 'uuid', required: true, reference: { table: 'sms_providers', field: 'id', onDelete: 'CASCADE' } },
    numberValue: { type: 'string', required: true, length: 60, unique: true },
    numberKind: {
      type: 'enum', enumName: 'sms_number_kind_enum',
      enum: ['long_code', 'short_code', 'toll_free', 'alphanumeric_sender_id', 'whatsapp_business_number', 'rcs_agent', 'voice_only', 'shared_pool'],
      required: true, default: 'long_code',
    },
    e164: { type: 'string', length: 30 },
    countryCode: { type: 'string', length: 2 },
    regionLabel: { type: 'string', length: 100 },
    friendlyName: { type: 'string', length: 200 },
    capabilitySmsOutbound: { type: 'boolean', default: true },
    capabilitySmsInbound: { type: 'boolean', default: true },
    capabilityMms: { type: 'boolean', default: false },
    capabilityWhatsapp: { type: 'boolean', default: false },
    capabilityRcs: { type: 'boolean', default: false },
    capabilityVoice: { type: 'boolean', default: false },
    complianceState: {
      type: 'enum', enumName: 'sms_number_compliance_state_enum',
      enum: ['not_required', 'pending_registration', 'registered', 'rejected', 'expired', 'suspended_by_carrier', 'suspended_internally'],
      default: 'not_required',
    },
    a2pCampaignId: { type: 'string', length: 200 },
    a2pBrandId: { type: 'string', length: 200 },
    senderIdRegistrationRef: { type: 'string', length: 200 },
    monthlyCostUsd: { type: 'decimal', precision: 10, scale: 4 },
    setupCostUsd: { type: 'decimal', precision: 10, scale: 4 },
    leasedFromDate: { type: 'date' },
    leasedUntilDate: { type: 'date' },
    autoRenew: { type: 'boolean', default: true },
    purposeScope: {
      type: 'enum', enumName: 'sms_number_purpose_scope_enum',
      enum: ['transactional', 'marketing', 'support', 'two_factor_auth', 'verification', 'reminders', 'mixed', 'broadcast_only'],
      default: 'mixed',
    },
    assignedDepartmentName: { type: 'string', length: 200 },
    assignedToChannelId: { type: 'uuid', reference: { table: 'lc_channels', field: 'id', onDelete: 'SET NULL' } },
    inboundWebhookUrl: { type: 'string', length: 1000 },
    inboundRoutingExpression: { type: 'string', length: 1000 },
    quotaPerDay: { type: 'integer' },
    quotaUsedToday: { type: 'integer', default: 0 },
    messagesSentLifetime: { type: 'integer', default: 0 },
    messagesReceivedLifetime: { type: 'integer', default: 0 },
    isPrimary: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['numberValue'], unique: true },
    { columns: ['providerId', 'isActive'] },
    { columns: ['countryCode', 'numberKind'] },
    { columns: ['purposeScope', 'isActive'] },
  ]
}
