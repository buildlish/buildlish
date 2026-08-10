import { BaseModel, Model } from '@buildlish/core'

/**
 * SmsProvider — a third-party gateway we can send through. Carries
 * vendor identity, credentials (encrypted), supported channels (SMS /
 * WhatsApp / RCS / voice), price posture, failover order, and the
 * health/throughput stats so the router can pick the best provider
 * per destination.
 */
@Model({ tableName: 'sms_providers', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class SmsProvider extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    vendor: {
      type: 'enum', enumName: 'sms_provider_vendor_enum',
      enum: ['twilio', 'messagebird', 'vonage', 'unifonic', 'sinch', 'plivo', 'bandwidth', 'infobip', 'aws_sns', 'msg91', 'gupshup', 'whatsapp_cloud_api', 'mobitel', 'stc_pay_messaging', 'jawwy_sms', 'iotcomms', 'custom_smpp', 'self_hosted_kannel'],
      required: true, default: 'twilio',
    },
    supportedChannelsJson: { type: 'jsonb' },
    accountSidEncrypted: { type: 'string', length: 1000 },
    authTokenEncrypted: { type: 'string', length: 1000 },
    apiKeyEncrypted: { type: 'string', length: 1000 },
    apiSecretEncrypted: { type: 'string', length: 1000 },
    accountIdentifier: { type: 'string', length: 200 },
    baseApiUrl: { type: 'string', length: 500 },
    webhookCallbackUrl: { type: 'string', length: 1000 },
    webhookSigningSecretEncrypted: { type: 'string', length: 1000 },
    senderIdsAvailableJson: { type: 'jsonb' },
    supportsAlphanumericSender: { type: 'boolean', default: false },
    supportsLongCodes: { type: 'boolean', default: true },
    supportsShortCodes: { type: 'boolean', default: false },
    supportsTollFree: { type: 'boolean', default: false },
    supportsWhatsappTemplates: { type: 'boolean', default: false },
    supportsMms: { type: 'boolean', default: false },
    supportsRichMedia: { type: 'boolean', default: false },
    pricePerSmsUsd: { type: 'decimal', precision: 10, scale: 6 },
    pricePerMmsUsd: { type: 'decimal', precision: 10, scale: 6 },
    pricePerWhatsappUsd: { type: 'decimal', precision: 10, scale: 6 },
    pricePerVoiceMinUsd: { type: 'decimal', precision: 10, scale: 6 },
    monthlyFeeUsd: { type: 'decimal', precision: 10, scale: 2 },
    routingPreferenceCountriesJson: { type: 'jsonb' },
    failoverPriority: { type: 'integer', default: 100 },
    rateLimitPerSecond: { type: 'integer' },
    rateLimitPerDay: { type: 'integer' },
    healthState: {
      type: 'enum', enumName: 'sms_provider_health_state_enum',
      enum: ['healthy', 'degraded', 'failing', 'circuit_open', 'maintenance', 'suspended_by_us', 'suspended_by_vendor'],
      default: 'healthy',
    },
    lastHealthCheckAt: { type: 'datetime' },
    successRate24hPct: { type: 'decimal', precision: 5, scale: 2 },
    averageDeliveryLatencyMs: { type: 'integer' },
    monthSpendUsd: { type: 'decimal', precision: 12, scale: 4, default: 0 },
    messagesSentToday: { type: 'integer', default: 0 },
    messagesFailedToday: { type: 'integer', default: 0 },
    state: {
      type: 'enum', enumName: 'sms_provider_state_enum',
      enum: ['draft', 'testing', 'live', 'paused', 'sunset', 'archived'],
      required: true, default: 'draft',
    },
    isDefault: { type: 'boolean', default: false },
    notes: { type: 'text' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['vendor', 'state'] },
    { columns: ['state', 'failoverPriority'] },
    { columns: ['healthState'] },
  ]
}
