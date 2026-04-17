/**
 * Queue Worker — standalone microservice entry point.
 *
 * Processes async jobs from the queue_jobs table using PostgreSQL SKIP LOCKED.
 * No Redis dependency — just PostgreSQL.
 *
 * Usage:
 *   DATABASE_URL=... PORT=8011 npx tsx modules/queue/standalone.ts
 */

import path from 'path'
import { fileURLToPath } from 'url'
import { createStandaloneService } from '@buildlish/core'
import { QueueJob, QueueWorker } from './models'
import { QueueProcessor } from './src/QueueProcessor'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const port = Number(process.env.PORT || 8011)
const gatewayUrl = process.env.GATEWAY_URL || 'http://localhost:3002'
const internalSecret = process.env.INTERNAL_SECRET
const concurrency = Number(process.env.QUEUE_CONCURRENCY || 5)
const queues = (process.env.QUEUE_NAMES || 'default').split(',')

createStandaloneService({
  manifest: path.join(__dirname, 'manifest.json'),
  models: [QueueJob, QueueWorker],
  port,
  gatewayUrl,
  internalSecret,

  setup: async (app) => {
    // Enqueue endpoint — any service can submit jobs
    app.post('/queue/enqueue', async (req, res) => {
      try {
        const job = await QueueProcessor.enqueue(req.body)
        res.json({ success: true, data: job })
      } catch (err: any) {
        res.status(400).json({ success: false, error: err.message })
      }
    })

    // Stats endpoint
    app.get('/queue/stats', async (_req, res) => {
      try {
        const stats = await QueueProcessor.getStats()
        res.json({ success: true, data: stats })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message })
      }
    })

    // Start the processor after tables are ready
    setTimeout(async () => {
      try {
        await QueueProcessor.start({
          gatewayUrl,
          internalSecret,
          concurrency,
          queues,
        })
      } catch (err: any) {
        console.error('Failed to start QueueProcessor:', err.message)
      }
    }, 2000)
  },
})
