import { logger, Express } from '@buildlish/core'

export * from './models'
export { TwilioAdapter } from './services/TwilioAdapter'

/**
 * Twilio submodule — first-class Twilio SMS (and WhatsApp-via-
 * Twilio) channel for Discuss. Upgrades the `sms` kind to offer the
 * Twilio adapter and adds a `twilio_whatsapp` option on WhatsApp.
 */
export class TwilioModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Twilio submodule...')
      const { registerTwilioModels } = await import('./models/index.js')
      await registerTwilioModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      const { AdapterRegistry, ChannelKindRegistry } = await import('@buildlish/module-discuss')
      const { TwilioAdapter } = await import('./services/TwilioAdapter.js')
      AdapterRegistry.register(TwilioAdapter)

      const twilioSetup = [
        { key: 'accountSid', label: 'Account SID', type: 'string' as const, required: true },
        { key: 'authToken', label: 'Auth token', type: 'secret' as const, required: true },
        { key: 'fromNumber', label: 'From number', type: 'string' as const, required: false },
        { key: 'messagingServiceSid', label: 'Messaging Service SID', type: 'string' as const, required: false },
      ]

      ChannelKindRegistry.register({
        code: 'sms',
        displayName: 'SMS',
        icon: 'phone',
        color: '#F59E0B',
        direction: 'external',
        description: 'Two-way SMS via Twilio — delivery receipts and MMS supported.',
        category: 'messaging',
        sequence: 62,
        capabilities: { send_text: true, send_media: true },
        docsUrl: 'https://www.twilio.com/docs/messaging',
        adapters: [
          {
            code: 'twilio',
            label: 'Twilio (recommended)',
            recommended: true,
            webhookPathTemplate: '/api/twilio/webhook/{channelCode}',
            setupFields: twilioSetup,
            instructions: [
              'In the **Twilio Console**, set the messaging webhook for your number/Messaging Service to the URL below.',
              'Set the status callback URL to the same path to receive delivery receipts.',
            ],
          },
          {
            code: 'composio',
            label: 'Composio bridge',
            webhookPathTemplate: '/api/discuss/webhook/composio?channel={channelCode}&kind=sms',
            setupFields: [
              { key: 'composioConnectionId', label: 'Composio connection ID', type: 'string', required: true },
              { key: 'fromNumber', label: 'From number', type: 'string', required: true },
            ],
          },
        ],
      })
      logger.info('   ↳ TwilioAdapter registered + sms kind upgraded')
      this.initialized = true
      logger.info('Twilio submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize Twilio submodule', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      const { createTwilioWebhookRouter } = await import('./routes/webhook.js')
      app.use('/api/twilio', createTwilioWebhookRouter())
      this.apisGenerated = true
      logger.info('Twilio submodule APIs generated')
    } catch (error) {
      logger.error('Failed to generate Twilio submodule APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Twilio submodule has no seed data')
  }
}
