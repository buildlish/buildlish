import { BaseModel, Model } from '@buildlish/core'

/**
 * SmsDeliveryReceipt — raw DLR / status callback from the carrier or
 * provider. Multiple receipts can land per message (queued → sent →
 * delivered → read). Stored append-only for audit and reconciliation.
 */
@Model({ tableName: 'sms_delivery_receipts', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class SmsDeliveryReceipt extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    messageId: { type: 'uuid', required: true, reference: { table: 'sms_messages', field: 'id', onDelete: 'CASCADE' } },
    providerId: { type: 'uuid', reference: { table: 'sms_providers', field: 'id', onDelete: 'SET NULL' } },
    providerMessageId: { type: 'string', length: 200 },
    receivedAt: { type: 'datetime', required: true, default: 'NOW()' },
    statusKind: {
      type: 'enum', enumName: 'sms_dlr_status_kind_enum',
      enum: ['queued', 'submitted', 'sent_to_carrier', 'accepted_by_carrier', 'delivered_to_handset', 'read_by_recipient', 'failed_undelivered', 'rejected_by_carrier', 'expired_unknown', 'blocked_handset_off', 'blocked_invalid_number', 'blocked_blacklist', 'opt_out_received', 'spam_marked', 'returned_to_sender'],
      required: true, default: 'queued',
    },
    statusDetail: { type: 'string', length: 500 },
    carrierName: { type: 'string', length: 200 },
    carrierCountryCode: { type: 'string', length: 2 },
    carrierErrorCode: { type: 'string', length: 60 },
    networkType: {
      type: 'enum', enumName: 'sms_dlr_network_type_enum',
      enum: ['gsm', 'cdma', 'lte', '5g', 'voip', 'satellite', 'whatsapp_data', 'unknown'],
    },
    latencyToHandsetMs: { type: 'integer' },
    rawPayloadJson: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['messageId', 'receivedAt'] },
    { columns: ['providerMessageId'] },
    { columns: ['statusKind', 'receivedAt'] },
  ]
}
