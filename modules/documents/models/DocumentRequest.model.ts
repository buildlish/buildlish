import { BaseModel, Model } from '@buildlish/core'

/**
 * DocumentRequest — "ask someone (customer, vendor, employee, candidate)
 * for documents". The single engine that replaces every domain-specific
 * onboarding API across HR, sales, KYC, accounting.
 *
 * Lifecycle:
 *   1. Staff creates request, picks N DocumentTypes for the recipient
 *      to upload (via DocumentRequestItem rows).
 *   2. System mints a public, unguessable URL (token-based, like Midday
 *      invoice URLs) and emails/SMS-es the recipient.
 *   3. Recipient opens the portal, sees the checklist, uploads files.
 *   4. Each upload creates a Document linked to its DocumentRequestItem.
 *   5. DocumentType's validationRules run automatically; the request
 *      progresses when every item is satisfied.
 *   6. Optional review step before final approval.
 *
 * The request is polymorphic to any module's record (`requestedForModel`/
 * `requestedForRecordId`) so:
 *   - HR creates onboarding request for an Employee
 *   - Sales creates KYC request for a Lead
 *   - Accounting creates vendor-setup request for a Contact
 *   - Compliance creates audit-evidence request for an Invoice
 * — all use the same model, same portal, same validation, same code path.
 *
 * No documents-side API needs to know about HR / Sales / Accounting.
 */
@Model({
  tableName: 'doc_requests',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentRequest extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // DREQ-2026-00001
    name: { type: 'string', required: true, length: 300 },                      // 'Vendor onboarding — Acme Industries'
    description: { type: 'text' },
    purpose: { type: 'string', length: 300 },                                   // shown to recipient

    requestKind: {
      type: 'enum',
      enumName: 'doc_request_kind_enum',
      enum: ['onboarding', 'kyc', 'kyb', 'aml', 'employee_onboarding', 'employee_offboarding', 'expense_substantiation', 'tax_compliance', 'audit_evidence', 'periodic_refresh', 'one_off', 'custom'],
      required: true,
      default: 'onboarding',
    },

    // ─── Recipient ──────────────────────────────────────────────────
    recipientKind: {
      type: 'enum',
      enumName: 'doc_request_recipient_kind_enum',
      enum: ['contact', 'user', 'employee', 'partner', 'anonymous_email'],
      required: true,
      default: 'contact',
    },
    recipientContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    recipientUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    recipientEmail: { type: 'string', length: 300 },
    recipientPhone: { type: 'string', length: 50 },
    recipientName: { type: 'string', length: 200 },                             // for display in portal
    recipientLocale: { type: 'string', length: 10 },                            // portal language

    // ─── Polymorphic target (what record the documents will attach to) ─
    requestedForModel: { type: 'string', length: 100 },                         // 'hr_employees','contacts','sales_leads'…
    requestedForRecordId: { type: 'uuid' },
    requestedForRecordName: { type: 'string', length: 300 },                    // denorm display

    // ─── Public access ──────────────────────────────────────────────
    publicToken: { type: 'string', length: 120, unique: true },                 // unguessable URL token
    publicShortLink: { type: 'string', length: 60 },                            // /r/AB12CD
    publicUrl: { type: 'string', length: 500 },
    portalEnabled: { type: 'boolean', default: true },
    portalPasswordHash: { type: 'string', length: 200 },                        // optional gate
    requiresOtp: { type: 'boolean', default: false },                           // OTP to recipientEmail on access

    // ─── Lifecycle ──────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'doc_request_state_enum',
      enum: ['draft', 'ready_to_send', 'sent', 'opened', 'in_progress', 'submitted', 'awaiting_review', 'changes_requested', 'approved', 'rejected', 'expired', 'cancelled', 'archived'],
      required: true,
      default: 'draft',
    },

    sentAt: { type: 'datetime' },
    firstOpenedAt: { type: 'datetime' },
    lastActivityAt: { type: 'datetime' },
    submittedAt: { type: 'datetime' },
    reviewedAt: { type: 'datetime' },
    decidedAt: { type: 'datetime' },

    dueAt: { type: 'datetime' },
    expiresAt: { type: 'datetime' },

    // ─── Reminder cadence ──────────────────────────────────────────
    reminderPolicy: { type: 'jsonb' },                                          // {schedule:[3,7,14], maxReminders:3}
    remindersSent: { type: 'integer', default: 0 },
    lastReminderAt: { type: 'datetime' },
    nextReminderAt: { type: 'datetime' },

    // ─── Progress (cached) ──────────────────────────────────────────
    itemsTotal: { type: 'integer', default: 0 },
    itemsRequired: { type: 'integer', default: 0 },
    itemsSubmitted: { type: 'integer', default: 0 },
    itemsAccepted: { type: 'integer', default: 0 },
    itemsRejected: { type: 'integer', default: 0 },
    progressPct: { type: 'decimal', precision: 5, scale: 2, default: '0' },

    // ─── Folder where uploaded docs land ───────────────────────────
    targetFolderId: { type: 'uuid', reference: { table: 'doc_folders', field: 'id', onDelete: 'SET NULL' } },

    // ─── Ownership / review ────────────────────────────────────────
    requestedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    assignedReviewerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reviewerComments: { type: 'text' },
    decisionRationale: { type: 'text' },
    requestedViaModule: { type: 'string', length: 100 },                        // 'hr','accounting-banking','sales'

    // ─── Template (when this was spawned from a saved checklist) ──
    templateCode: { type: 'string', length: 80 },                               // e.g. 'vendor_kyc_v2'

    // ─── Notification channels ─────────────────────────────────────
    notifyByEmail: { type: 'boolean', default: true },
    notifyBySms: { type: 'boolean', default: false },
    notifyByWhatsapp: { type: 'boolean', default: false },
    portalBrandingId: { type: 'uuid' },                                         // pick a custom theme for portal page

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['publicToken'], unique: true },
    { columns: ['state', 'dueAt'] },
    { columns: ['recipientContactId'] },
    { columns: ['recipientEmail'] },
    { columns: ['requestedForModel', 'requestedForRecordId'] },
    { columns: ['requestedByUserId'] },
    { columns: ['assignedReviewerUserId', 'state'] },
    { columns: ['nextReminderAt', 'state'] },
    { columns: ['templateCode'] },
  ]
}
