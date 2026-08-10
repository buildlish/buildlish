import { logger } from '@buildlish/core'

export * from './models'
export { EmailAdapter } from './services/EmailAdapter'
export { EmailPoller } from './services/EmailPoller'

/**
 * Email submodule — first-class email channel for Discuss over
 * IMAP (inbound poll) + SMTP (outbound). No webhook; a poll loop
 * pulls new mail. mailparser/imapflow/nodemailer are optional deps,
 * lazily imported by the adapter.
 */
export class EmailModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Email submodule...')
      const { registerEmailModels } = await import('./models/index.js')
      await registerEmailModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      const { AdapterRegistry, ChannelKindRegistry } = await import('@buildlish/module-discuss')
      const { EmailAdapter } = await import('./services/EmailAdapter.js')
      AdapterRegistry.register(EmailAdapter)

      ChannelKindRegistry.register({
        code: 'email',
        displayName: 'Email',
        icon: 'mail',
        color: '#64748B',
        direction: 'external',
        description: 'Inbound + outbound email over your own IMAP/SMTP mailbox.',
        category: 'email',
        sequence: 71,
        capabilities: { send_text: true, send_media: true },
        adapters: [
          {
            code: 'email_imap',
            label: 'IMAP / SMTP (recommended)',
            recommended: true,
            setupFields: [
              { key: 'imapHost', label: 'IMAP host', type: 'string', required: true },
              { key: 'imapUser', label: 'IMAP user', type: 'string', required: true },
              { key: 'imapPassword', label: 'IMAP password', type: 'secret', required: true },
              { key: 'smtpHost', label: 'SMTP host', type: 'string', required: true },
              { key: 'smtpUser', label: 'SMTP user', type: 'string', required: false },
              { key: 'smtpPassword', label: 'SMTP password', type: 'secret', required: false },
              { key: 'fromAddress', label: 'From address', type: 'string', required: true },
            ],
            instructions: [
              'Use an app password if your provider requires one (Gmail / Outlook).',
              'IMAP is polled on the channel\'s interval; replies go out over SMTP.',
            ],
          },
          {
            code: 'composio',
            label: 'Composio mailbox',
            webhookPathTemplate: '/api/discuss/webhook/composio?channel={channelCode}&kind=email',
            setupFields: [
              { key: 'composioConnectionId', label: 'Composio connection ID', type: 'string', required: true },
              { key: 'fromAddress', label: 'From address', type: 'string', required: true },
            ],
          },
        ],
      })

      // Start the poll loop (single-tenant/dev convenience; drive
      // from cron per-tenant in multi-tenant deployments).
      const { EmailPoller } = await import('./services/EmailPoller.js')
      EmailPoller.start()
      logger.info('   ↳ EmailAdapter registered + poller started')
      this.initialized = true
      logger.info('Email submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize Email submodule', error)
      throw error
    }
  }

  static async generateApis(): Promise<void> {
    // No routes — email is poll-based, not webhook-based.
  }

  static async seed(): Promise<void> {
    logger.info('Email submodule has no seed data')
  }
}
