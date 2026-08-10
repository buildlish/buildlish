import { BaseModel, Model } from '@buildlish/core'

/**
 * WhatsAppTemplate — Meta-approved message template.
 *
 * Templates are the ONLY way to message a recipient outside the
 * 24-hour Customer Service Window. Each template is submitted to
 * Meta, reviewed (PENDING → APPROVED | REJECTED), and once
 * APPROVED can be sent freely (subject to category pricing).
 *
 * Categories:
 *   • marketing      — promotional, billable per conversation
 *   • utility        — transactional (receipts, alerts), cheaper
 *   • authentication — OTPs / passwords, separate billing
 *
 * Components: header / body / footer / buttons. Each may contain
 * `{{1}}, {{2}}, ...` placeholders that get substituted at send
 * time. Stored in `WhatsAppTemplateComponent` rows for fine-grain
 * editing; the assembled JSON shape Meta wants is rendered on
 * save into `componentsJson` for fast send.
 *
 * `status` mirrors Meta's review state — synced by the cron poll.
 * `qualityScore` (Meta-reported) drives ranking when the agent
 * picks "the best template for this intent".
 */
@Model({
  tableName: 'wa_templates',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A WhatsApp message template approved by Meta.',
    module: 'discuss.whatsapp',
    nameField: 'name',
    summaryFields: ['category', 'language', 'status', 'qualityScore'],
  },
  workflow: {
    field: 'status',
    states: {
      draft:     { label: 'Draft',     sequence: 10, color: '#94A3B8' },
      submitted: { label: 'Submitted', sequence: 20, color: '#F59E0B' },
      approved:  { label: 'Approved',  sequence: 30, color: '#10B981' },
      rejected:  { label: 'Rejected',  sequence: 40, color: '#EF4444' },
      paused:    { label: 'Paused',    sequence: 50, color: '#64748B' },
      disabled:  { label: 'Disabled',  sequence: 60, color: '#64748B' },
    },
    transitions: [
      { from: 'draft',     to: 'submitted', groups: ['marketing'] },
      { from: 'submitted', to: 'approved' },
      { from: 'submitted', to: 'rejected' },
      { from: 'approved',  to: 'paused' },
      { from: 'paused',    to: 'approved' },
      { from: 'approved',  to: 'disabled' },
      { from: 'rejected',  to: 'draft' },
    ],
  },
})
export class WhatsAppTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    /** Owning channel — templates belong to the WABA, which we
     *  scope per channel for clarity. Sales templates and support
     *  templates live on their respective phone numbers. */
    channelId: {
      type: 'uuid',
      required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },

    /** Stable identifier across submit/approve cycles. Must match
     *  Meta's `name` field (snake_case, ≤512 chars). */
    name: { type: 'string', length: 200, required: true },
    /** Meta-side id — populated after submit; null while draft. */
    metaTemplateId: { type: 'string', length: 100 },

    category: {
      type: 'enum',
      enumName: 'wa_template_category',
      enum: ['marketing', 'utility', 'authentication'],
      required: true,
    },

    /** Language code Meta expects (en_US, ar_SA, …). */
    language: { type: 'string', length: 12, required: true },

    status: {
      type: 'enum',
      enumName: 'wa_template_status',
      enum: ['draft', 'submitted', 'approved', 'rejected', 'paused', 'disabled'],
      default: 'draft',
    },

    /** Meta-reported quality (green/yellow/red). Updated by the
     *  daily sync job. */
    qualityScore: {
      type: 'enum',
      enumName: 'wa_template_quality',
      enum: ['unknown', 'green', 'yellow', 'red'],
      default: 'unknown',
    },

    /** Pre-rendered Meta payload for send-time speed.
     *  See WhatsAppTemplateComponent for the editable source. */
    componentsJson: { type: 'jsonb' },

    /** What this template is FOR — drives agent picking. The AI's
     *  template_pick skill matches `purpose` against the
     *  conversation intent before listing candidates. */
    purpose: { type: 'string', length: 100 },
    description: { type: 'text' },

    /** Meta rejection reason when status='rejected'. */
    rejectionReason: { type: 'text' },

    /** Last time we synced this template's state from Meta. */
    metaLastSyncedAt: { type: 'datetime' },

    /** Usage stats — populated by Message send hook so we know
     *  which templates actually get sent. */
    sendCount: { type: 'integer', default: 0 },
    lastSentAt: { type: 'datetime' },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId', 'name', 'language'], unique: true },
    { columns: ['metaTemplateId'] },
    { columns: ['status'] },
    { columns: ['category'] },
    { columns: ['purpose'] },
  ]
}
