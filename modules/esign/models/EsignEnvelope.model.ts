import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * EsignEnvelope — a single signing transaction. One envelope wraps one
 * document (or merged set), routed to one or more signers per the
 * signing flow. Every state change is recorded in
 * `esign_signature_events` for evidentiary purposes.
 */
@Model({ tableName: 'esign_envelopes', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class EsignEnvelope extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    subject: { type: 'string', required: true, length: 300 },
    message: { type: 'text' },
    templateId: { type: 'uuid', reference: { table: 'esign_templates', field: 'id', onDelete: 'SET NULL' } },
    sourceDocumentId: { type: 'uuid', reference: { table: 'documents_documents', field: 'id', onDelete: 'SET NULL' } },
    sourceAttachmentId: { type: 'uuid', reference: { table: 'attachments', field: 'id', onDelete: 'SET NULL' } },
    sourceFileUrl: { type: 'string', length: 1000 },
    sourceFileHash: { type: 'string', length: 128 },
    finalizedFileUrl: { type: 'string', length: 1000 },
    finalizedFileHash: { type: 'string', length: 128 },
    certificateFileUrl: { type: 'string', length: 1000 },
    pageCount: { type: 'integer' },
    signingFlow: {
      type: 'enum', enumName: 'esign_envelope_signing_flow_enum',
      enum: ['sequential', 'parallel', 'hybrid'],
      default: 'sequential',
    },
    state: {
      type: 'enum', enumName: 'esign_envelope_state_enum',
      enum: ['draft', 'pending_send', 'sent', 'partially_signed', 'awaiting_other_signers', 'completed', 'declined', 'voided', 'expired', 'failed_authentication'],
      required: true, default: 'draft',
    },
    sentAt: { type: 'datetime' },
    firstSignedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    declinedAt: { type: 'datetime' },
    declinedReason: { type: 'string', length: 500 },
    voidedAt: { type: 'datetime' },
    voidedReason: { type: 'string', length: 500 },
    expiresAt: { type: 'datetime' },
    reminderCadence: {
      type: 'enum', enumName: 'esign_envelope_reminder_cadence_enum',
      enum: ['none', 'daily', 'every_2_days', 'every_3_days', 'weekly', 'custom'],
      default: 'every_3_days',
    },
    requireSignerAuthentication: { type: 'boolean', default: false },
    authenticationMethod: {
      type: 'enum', enumName: 'esign_envelope_auth_method_enum',
      enum: ['none', 'email_otp', 'sms_otp', 'phone_call', 'kba', 'id_verification', 'sso'],
      default: 'email_otp',
    },
    requireWitness: { type: 'boolean', default: false },
    requireDrawnSignature: { type: 'boolean', default: false },
    allowDelegation: { type: 'boolean', default: true },
    locale: { type: 'string', length: 10, default: 'en' },
    senderUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    senderEmail: { type: 'string', length: 300 },
    senderName: { type: 'string', length: 200 },
    relatedRecordType: { type: 'string', length: 100 },
    relatedRecordId: { type: 'uuid' },
    salesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'SET NULL' } },
    purchaseOrderId: { type: 'uuid', reference: { table: 'ops_purchase_orders', field: 'id', onDelete: 'SET NULL' } },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    signersTotal: { type: 'integer', default: 0 },
    signersCompleted: { type: 'integer', default: 0 },
    progressPct: { type: 'decimal', precision: 5, scale: 2, default: 0 },
    legalDisclosureText: { type: 'text' },
    legalDisclosureAcceptedAt: { type: 'datetime' },
    tags: { type: 'tags' },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state', 'expiresAt'] },
    { columns: ['senderUserId', 'state'] },
    { columns: ['templateId'] },
    { columns: ['relatedRecordType', 'relatedRecordId'] },
    { columns: ['contactId'] },
    { columns: ['employeeId'] },
  ]

  static async actionSend(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'sent', sentAt: now })
      eventBus.emit('esign:envelope_sent', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} envelope(s) sent`, type: 'success' as const }
  }

  static async actionVoid(ids: string[], reason?: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'voided', voidedAt: now, voidedReason: reason })
      eventBus.emit('esign:envelope_voided', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} envelope(s) voided`, type: 'warning' as const }
  }

  static async actionResend(ids: string[]) {
    for (const id of ids) eventBus.emit('esign:envelope_resent', { id })
    return { effect: 'reload' as const, message: `${ids.length} envelope(s) re-sent`, type: 'info' as const }
  }
}
