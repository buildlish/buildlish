import { BaseModel, Model } from '@buildlish/core'

/**
 * EsignTemplate — reusable envelope blueprint. Stores the source document,
 * pre-placed signature/field anchors, and the default signing flow so
 * that recurring contracts (NDAs, offer letters, vendor agreements) can
 * be fired off as one-click envelopes.
 */
@Model({ tableName: 'esign_templates', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class EsignTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    category: {
      type: 'enum', enumName: 'esign_template_category_enum',
      enum: ['nda', 'offer_letter', 'employment_contract', 'sales_contract', 'purchase_order', 'lease', 'msa', 'sow', 'consent', 'authorization', 'waiver', 'invoice_acknowledgement', 'kyc', 'tax_form', 'other'],
      default: 'other',
    },
    sourceDocumentId: { type: 'uuid', reference: { table: 'documents_documents', field: 'id', onDelete: 'SET NULL' } },
    sourceAttachmentId: { type: 'uuid', reference: { table: 'attachments', field: 'id', onDelete: 'SET NULL' } },
    sourceFileUrl: { type: 'string', length: 1000 },
    sourceFileHash: { type: 'string', length: 128 },
    signerRoles: { type: 'jsonb' },
    fieldDefinitions: { type: 'jsonb' },
    signingFlow: {
      type: 'enum', enumName: 'esign_template_signing_flow_enum',
      enum: ['sequential', 'parallel', 'hybrid'],
      default: 'sequential',
    },
    defaultExpiryDays: { type: 'integer', default: 30 },
    defaultReminderCadence: {
      type: 'enum', enumName: 'esign_template_reminder_cadence_enum',
      enum: ['none', 'daily', 'every_2_days', 'every_3_days', 'weekly', 'custom'],
      default: 'every_3_days',
    },
    defaultLocale: { type: 'string', length: 10, default: 'en' },
    defaultMessageSubject: { type: 'string', length: 300 },
    defaultMessageBody: { type: 'text' },
    requireSignerAuthentication: { type: 'boolean', default: false },
    authenticationMethod: {
      type: 'enum', enumName: 'esign_template_auth_method_enum',
      enum: ['none', 'email_otp', 'sms_otp', 'phone_call', 'kba', 'id_verification', 'sso'],
      default: 'email_otp',
    },
    requireDrawnSignature: { type: 'boolean', default: false },
    allowDelegation: { type: 'boolean', default: true },
    requireWitness: { type: 'boolean', default: false },
    legalDisclosureText: { type: 'text' },
    timesUsed: { type: 'integer', default: 0 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['category', 'isActive'] },
  ]
}
