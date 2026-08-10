import path from 'path'
import { fileURLToPath } from 'url'
import { createStandaloneService } from '@buildlish/core'
import { WebhookSubscription, WebhookEventDelivery } from './models'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const port = Number(process.env.PORT || 8013)
const gatewayUrl = process.env.GATEWAY_URL || 'http://localhost:3002'
const internalSecret = process.env.INTERNAL_SECRET

createStandaloneService({
  manifest: path.join(__dirname, 'manifest.json'),
  models: [WebhookSubscription, WebhookEventDelivery],
  port,
  gatewayUrl,
  internalSecret,

  setup: async () => {
    const { startWebhookBridge } = await import('./src/WebhookBridge.js')
    startWebhookBridge()
  },
})
