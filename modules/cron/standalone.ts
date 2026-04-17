/**
 * Cron Job Handler — standalone microservice entry point.
 *
 * Runs scheduled jobs using BullMQ repeatable jobs backed by Redis.
 * Can execute server actions, API calls, and webhooks on a cron schedule.
 *
 * Usage:
 *   DATABASE_URL=... REDIS_URL=... GATEWAY_URL=http://localhost:3002 npx tsx modules/cron/standalone.ts
 *
 * The module works both embedded (default) and standalone (opt-in).
 */

import path from 'path'
import { fileURLToPath } from 'url'
import { createStandaloneService } from '@buildlish/core'
import { CronJob, CronJobLog } from './models'
import { CronRunner } from './src/CronRunner'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const port = Number(process.env.PORT || 8010)
const gatewayUrl = process.env.GATEWAY_URL || 'http://localhost:3002'
const internalSecret = process.env.INTERNAL_SECRET

createStandaloneService({
  manifest: path.join(__dirname, 'manifest.json'),
  models: [CronJob, CronJobLog],
  port,
  gatewayUrl,
  internalSecret,

  // Start the cron runner after tables and API are ready
  setup: async (app) => {
    // Custom endpoint: force sync all jobs (re-read from DB)
    app.post('/cron/sync', async (_req, res) => {
      try {
        await CronRunner.syncJobs()
        res.json({ success: true, message: 'Jobs synced' })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message })
      }
    })

    // Start the cron runner after a small delay to let tables be created
    setTimeout(async () => {
      try {
        await CronRunner.start(gatewayUrl, internalSecret)
      } catch (err: any) {
        console.error('Failed to start CronRunner:', err.message)
      }
    }, 2000)
  },
})
