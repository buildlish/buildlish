import type { Request, Response, RouterType } from '@buildlish/core'

import { ImportJob } from '../models/ImportJob.model'
import { ImportEngine } from '../services/ImportEngine'
import { ExportEngine } from '../services/ExportEngine'
import { CSVParser } from '../services/CSVParser'
import { Router } from "@buildlish/core";

/**
 *   POST /api/commerce/import/preview   { targetModel, content, format? }
 *      → returns parsed headers + first 5 rows + suggested mapping
 *
 *   POST /api/commerce/import/jobs       { filename, targetModel, content,
 *                                          mapping, upsertByField?, dryRun? }
 *      → creates ImportJob + starts running synchronously
 *        (long-running jobs would queue; for MVP we run in-line)
 *
 *   GET  /api/commerce/import/jobs/:id   → status + errors
 *
 *   POST /api/commerce/export/:model     { where?, limit?, format: 'csv'|'json' }
 *      → streams the export
 */
export function createImportExportRouter(): RouterType {
  const router = Router()

  router.post('/import/preview', async (req: Request, res: Response) => {
    try {
      const content = String(req.body?.content || '')
      if (!content) return res.status(400).json({ ok: false, error: 'content required' })
      const parsed = CSVParser.parse(content)
      // Simple mapping heuristic: snake_case → camelCase
      const mapping: Record<string, string> = {}
      for (const h of parsed.headers) {
        mapping[h] = h
          .toLowerCase()
          .replace(/[^a-z0-9]+(.)/g, (_, c) => (c ?? '').toUpperCase())
          .replace(/^([A-Z])/, (m) => m.toLowerCase())
      }
      res.json({
        headers: parsed.headers,
        sampleRows: parsed.rows.slice(0, 5),
        totalRows: parsed.rows.length,
        suggestedMapping: mapping,
      })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/import/jobs', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const job: any = await (ImportJob as any).create({
        filename: body.filename || 'import.csv',
        targetModel: body.targetModel,
        sourceContent: body.content,
        format: body.format || 'csv',
        mapping: body.mapping,
        upsertByField: body.upsertByField,
        dryRun: !!body.dryRun,
        state: 'queued',
      })
      const result = await ImportEngine.run({ jobId: job.id })
      const updated = await (ImportJob as any).findById(job.id)
      res.json({ ok: result.ok, job: updated, result })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/import/jobs/:id', async (req: Request, res: Response) => {
    const job: any = await (ImportJob as any).findById(req.params.id).catch(() => null)
    if (!job) return res.status(404).json({ ok: false, error: 'Not found' })
    res.json(job)
  })

  router.post('/export/:model', async (req: Request, res: Response) => {
    try {
      const format = String(req.body?.format || 'csv')
      if (format === 'json') {
        const data = await ExportEngine.exportJson({
          model: req.params.model,
          where: req.body?.where,
          limit: req.body?.limit,
        })
        res.json(data)
      } else {
        const csv = await ExportEngine.exportCsv({
          model: req.params.model,
          where: req.body?.where,
          limit: req.body?.limit,
          columns: req.body?.columns,
        })
        res.setHeader('Content-Type', 'text/csv')
        res.setHeader('Content-Disposition', `attachment; filename="${req.params.model}.csv"`)
        res.send(csv)
      }
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}
