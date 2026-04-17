/**
 * Audit Trail — standalone microservice entry point.
 *
 * Provides field-level audit trail storage and query APIs.
 *
 * Usage:
 *   DATABASE_URL=... PORT=8012 npx tsx modules/audit/standalone.ts
 */

import path from 'path'
import { fileURLToPath } from 'url'
import { createStandaloneService } from '@buildlish/core'
import { AuditTrail } from './models'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const port = Number(process.env.PORT || 8012)
const gatewayUrl = process.env.GATEWAY_URL || 'http://localhost:3002'
const internalSecret = process.env.INTERNAL_SECRET

createStandaloneService({
  manifest: path.join(__dirname, 'manifest.json'),
  models: [AuditTrail],
  port,
  gatewayUrl,
  internalSecret,

  setup: async (app) => {
    // Query audit history for a specific record
    app.get('/audit/history/:model/:recordId', async (req, res) => {
      try {
        const { model, recordId } = req.params
        const limit = Number(req.query.limit || 50)
        const offset = Number(req.query.offset || 0)

        const entries = await AuditTrail.findAll({
          where: { model, recordId: recordId },
          orderBy: ['timestamp DESC'],
          limit,
          offset,
        })

        res.json({ success: true, data: entries })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message })
      }
    })

    // Query audit history for a specific model (all records)
    app.get('/audit/model/:model', async (req, res) => {
      try {
        const { model } = req.params
        const limit = Number(req.query.limit || 50)
        const offset = Number(req.query.offset || 0)

        const entries = await AuditTrail.findAll({
          where: { model },
          orderBy: ['timestamp DESC'],
          limit,
          offset,
        })

        res.json({ success: true, data: entries })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message })
      }
    })
  },
})
