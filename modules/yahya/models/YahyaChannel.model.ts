import { BaseModel, Model } from '@buildlish/core'

/**
 * YahyaChannel — a tenant's binding to a messaging platform.
 *
 * One row per (tenant, platform, workspace). Holds the OAuth bundle
 * that lets us read inbound messages and post outbound ones, plus
 * the signing-secret used to verify webhook payloads.
 *
 * The webhook URL is derived from `code` + a routing path; rotating
 * a code is destructive (it changes the URL), so we soft-disable
 * channels rather than rename them.
 */
@Model({
  tableName: 'yahya_channels',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A configured messaging workspace binding (e.g. a Slack workspace, a WhatsApp Business number).',
    module: 'yahya',
    nameField: 'name',
    summaryFields: ['name', 'platform', 'externalRef', 'isActive'],
    approvalRequired: ['create', 'update', 'delete'],
  },
})
export class YahyaChannel extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 100, help: 'Stable identifier used in webhook URLs and grant rows (surfaceCode).' },
    name: { type: 'string', required: true, length: 200 },
    platform: {
      type: 'enum',
      enum: ['slack', 'whatsapp', 'telegram', 'discord', 'teams', 'email', 'sms', 'webhook'],
      required: true,
    },

    /** Platform-specific identifier — Slack team_id, WhatsApp phone id, etc. */
    externalRef: { type: 'string', length: 200 },

    /** Encrypted OAuth bundle / bot token. Same crypto layer as LlmCredential. */
    secretEncrypted: { type: 'text' },
    /** Used to verify inbound webhook signatures. Rotated independently of secretEncrypted. */
    signingSecret: { type: 'text' },

    /** Default agent invoked when no per-conversation override is set. */
    defaultAgentCode: { type: 'string', length: 100 },

    isActive: { type: 'boolean', default: true },
    /** When true, the channel still routes messages but never executes
     *  tool calls — useful for staging a new integration safely. */
    readOnly: { type: 'boolean', default: false },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['platform', 'externalRef'] },
    { columns: ['isActive'] },
  ]
}
