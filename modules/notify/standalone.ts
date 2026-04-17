/**
 * Notify — standalone microservice entry point.
 *
 * Multi-channel notification gateway with email, SMS, push, and in-app support.
 *
 * Usage:
 *   DATABASE_URL=... PORT=8013 npx tsx modules/notify/standalone.ts
 */

import path from 'path'
import { fileURLToPath } from 'url'
import { createStandaloneService } from '@buildlish/core'
import { NotifyTemplate, NotifyLog, NotifyPreference } from './models'
import { NotifyService } from './src/NotifyService'
import { EmailSender } from './src/EmailSender'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const port = Number(process.env.PORT || 8013)
const gatewayUrl = process.env.GATEWAY_URL || 'http://localhost:3002'
const internalSecret = process.env.INTERNAL_SECRET

createStandaloneService({
  manifest: path.join(__dirname, 'manifest.json'),
  models: [NotifyTemplate, NotifyLog, NotifyPreference],
  port,
  gatewayUrl,
  internalSecret,

  setup: async (app) => {
    // Send notification endpoint — any service can trigger
    app.post('/notify/send', async (req, res) => {
      try {
        const result = await NotifyService.send(req.body)
        res.json({ success: true, data: result })
      } catch (err: any) {
        res.status(400).json({ success: false, error: err.message })
      }
    })

    // Send direct (no template) notification
    app.post('/notify/send-direct', async (req, res) => {
      try {
        const result = await NotifyService.sendDirect(req.body)
        res.json({ success: true, data: result })
      } catch (err: any) {
        res.status(400).json({ success: false, error: err.message })
      }
    })

    // Verify SMTP connection
    app.get('/notify/email/verify', async (_req, res) => {
      try {
        const ok = await EmailSender.verify()
        res.json({ success: true, smtp_connected: ok })
      } catch (err: any) {
        res.json({ success: true, smtp_connected: false, error: err.message })
      }
    })

    // Clear template cache
    app.post('/notify/cache/clear', (_req, res) => {
      NotifyService.clearTemplateCache()
      res.json({ success: true, message: 'Template cache cleared' })
    })
  },
})
