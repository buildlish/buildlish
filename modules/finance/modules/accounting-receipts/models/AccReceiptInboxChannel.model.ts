import { BaseModel, Model } from '@buildlish/core'

/**
 * AccReceiptInboxChannel — an inbound source that receipts arrive
 * from: a dedicated email address (receipts@yourorg), a shared drive
 * folder, a WhatsApp Business number (via the sms module), a Slack
 * channel, or a mobile-app upload target. Each channel routes to the
 * receipts copilot with its own defaults (currency, book, department).
 */
@Model({
  tableName: 'acc_receipt_inbox_channels',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'An inbound channel that receipts arrive on — email / drive / WhatsApp / Slack / mobile upload. Routes into the receipts copilot.',
    module: 'accounting-receipts',
    nameField: 'name',
    summaryFields: ['code', 'channelKind', 'address', 'defaultCurrencyCode', 'isActive'],
  },
})
export class AccReceiptInboxChannel extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    channelKind: {
      type: 'enum',
      enumName: 'acc_receipt_inbox_channel_kind_enum',
      enum: [
        'email_forward', 'email_polling_imap', 'email_google_workspace', 'email_microsoft_365',
        'drive_google', 'drive_dropbox', 'drive_onedrive', 'drive_sharepoint', 'drive_s3',
        'whatsapp_business', 'sms_mms', 'telegram_bot',
        'slack_channel', 'ms_teams_channel',
        'mobile_app_upload', 'web_upload', 'browser_extension',
        'ftp_sftp', 'api_direct', 'zapier_relay',
      ],
      required: true,
      default: 'email_forward',
    },
    address: { type: 'string', length: 500, help: 'The channel identifier — email address, folder path, phone number, Slack channel id.' },
    verifiedAt: { type: 'datetime' },

    inboxConnectionId: { type: 'uuid', reference: { table: 'acc_inbox_connections', field: 'id', onDelete: 'SET NULL' } },
    smsNumberId: { type: 'uuid', reference: { table: 'sms_numbers', field: 'id', onDelete: 'SET NULL' } },
    documentFolderPath: { type: 'string', length: 500 },
    pollingCronExpression: { type: 'string', length: 100 },
    webhookCallbackUrl: { type: 'string', length: 1000 },
    webhookSigningSecretCipher: { type: 'text' },
    cipherKeyId: { type: 'string', length: 100 },

    /** Routing defaults applied when items arrive. */
    defaultCompanyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    defaultBookId: { type: 'uuid', reference: { table: 'acc_books', field: 'id', onDelete: 'SET NULL' } },
    defaultDepartmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    defaultProjectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    defaultCostCenterId: { type: 'uuid', reference: { table: 'acc_cost_centers', field: 'id', onDelete: 'SET NULL' } },
    defaultAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    defaultCurrencyCode: { type: 'string', length: 3 },
    defaultLocale: { type: 'string', length: 10 },

    /** Filtering. */
    acceptedSenderPatternsJson: { type: 'jsonb' },
    blockedSenderPatternsJson: { type: 'jsonb' },
    acceptedFileExtensionsJson: { type: 'jsonb' },
    maxFileSizeMb: { type: 'integer', default: 25 },

    /** Copilot orchestration. */
    orchestratingAgentCode: { type: 'string', length: 100, default: 'ai.agent.receipts_copilot' },
    autoAcknowledgeReplyTemplate: { type: 'text' },
    forwardExtractedTicketsToHelpdeskQueueCode: { type: 'string', length: 60 },

    lastPolledAt: { type: 'datetime' },
    lastItemReceivedAt: { type: 'datetime' },
    itemsReceivedLifetime: { type: 'integer', default: 0 },
    itemsReceivedLast30d: { type: 'integer', default: 0 },
    ownerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['channelKind', 'isActive'] },
    { columns: ['address'] },
    { columns: ['defaultCompanyId', 'defaultBookId'] },
  ]
}
