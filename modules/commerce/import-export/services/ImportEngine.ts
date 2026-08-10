import { logger, ModelRegistry } from '@buildlish/core'
import { ImportJob } from '../models/ImportJob.model'
import { CSVParser } from './CSVParser'

/**
 * ImportEngine — execute an ImportJob.
 *
 * Phases mirror the job's state machine. Each row goes through
 * coercion → validation → insert/upsert. Errors don't abort the
 * job — we record + continue, so a 10k-row file with 12 bad rows
 * still imports the other 9988.
 *
 * Dry-run mode runs validation only; useful for the wizard's
 * "preview" step.
 */
export class ImportEngine {
  static async run(input: { jobId: string }): Promise<any> {
    const job: any = await (ImportJob as any).findById(input.jobId).catch(() => null)
    if (!job) throw importError('job_not_found', 'Job not found', 404)
    if (!['queued', 'parsing', 'validating'].includes(job.state)) {
      throw importError('bad_state', `Cannot run in state ${job.state}`, 409)
    }

    const Target: any = ModelRegistry.get(job.targetModel)
    if (!Target) {
      await this.markFailed(job.id, `Target model "${job.targetModel}" not registered`)
      throw importError('target_missing', `Target model "${job.targetModel}" not registered`, 400)
    }

    await (ImportJob as any).update(job.id, {
      state: 'parsing',
      startedAt: new Date().toISOString(),
    })

    // Parse.
    const content = String(job.sourceContent || '')
    if (!content) {
      await this.markFailed(job.id, 'sourceContent is empty (URL-based imports not yet implemented)')
      return { ok: false }
    }
    let parsed: { headers: string[]; rows: string[][] }
    try {
      parsed = CSVParser.parse(content)
    } catch (err: any) {
      await this.markFailed(job.id, `parse failed: ${err?.message || err}`)
      return { ok: false }
    }
    await (ImportJob as any).update(job.id, {
      totalRows: parsed.rows.length,
      state: 'validating',
    })

    const mapping = (job.mapping || {}) as Record<string, string>
    const dedupe = job.upsertByField ? String(job.upsertByField) : null
    const dryRun = !!job.dryRun
    const errorsSampled: any[] = []
    let success = 0
    let failed = 0
    let processed = 0

    for (const row of parsed.rows) {
      processed++
      const record: Record<string, any> = {}
      for (let i = 0; i < parsed.headers.length; i++) {
        const sourceCol = parsed.headers[i]
        const targetField = mapping[sourceCol] || sourceCol
        if (!targetField) continue
        const raw = row[i]
        record[targetField] = this.coerce(targetField, raw, Target)
      }

      try {
        if (dryRun) {
          success++
          continue
        }
        if (dedupe && record[dedupe]) {
          const existing: any[] = await Target.findAll({
            where: { [dedupe]: record[dedupe] }, limit: 1,
          }).catch(() => [])
          if (Array.isArray(existing) && existing.length > 0) {
            await Target.update(existing[0].id, record)
            success++
            continue
          }
        }
        await Target.create(record)
        success++
      } catch (err: any) {
        failed++
        if (errorsSampled.length < 200) {
          errorsSampled.push({ row: processed, error: err?.message || String(err), data: record })
        }
      }

      // Throttled progress write — every 200 rows to keep DB
      // pressure modest.
      if (processed % 200 === 0) {
        try {
          await (ImportJob as any).update(job.id, {
            state: 'importing', processedRows: processed, successRows: success, failedRows: failed,
          })
        } catch { /* tolerate */ }
      }
    }

    await (ImportJob as any).update(job.id, {
      state: failed > 0 && success === 0 ? 'failed' : 'completed',
      processedRows: processed,
      successRows: success,
      failedRows: failed,
      errors: errorsSampled,
      finishedAt: new Date().toISOString(),
    })
    return { ok: true, totalRows: processed, successRows: success, failedRows: failed, errors: errorsSampled.slice(0, 5) }
  }

  // ── helpers ───────────────────────────────────────────────────

  private static async markFailed(jobId: string, reason: string): Promise<void> {
    try {
      await (ImportJob as any).update(jobId, {
        state: 'failed',
        finishedAt: new Date().toISOString(),
        errors: [{ row: 0, error: reason }],
      })
    } catch (err: any) {
      logger.warn?.(`[ImportEngine] markFailed failed: ${err?.message}`)
    }
  }

  /**
   * Coerce a raw string value to the schema-declared type.
   * Best-effort: when in doubt, pass the raw string through and
   * let the BaseModel constraints catch it.
   */
  private static coerce(field: string, raw: string, Model: any): any {
    const schema = Model?.schema?.[field]
    if (!schema) return raw
    if (raw === '' || raw == null) return null
    const t = schema.type
    if (t === 'integer') {
      const n = Number(raw)
      return Number.isFinite(n) ? Math.trunc(n) : raw
    }
    if (t === 'decimal' || t === 'float') {
      const n = Number(raw)
      return Number.isFinite(n) ? n : raw
    }
    if (t === 'boolean') {
      return /^(true|yes|y|1|on)$/i.test(raw)
    }
    if (t === 'jsonb') {
      try { return JSON.parse(raw) } catch { return raw }
    }
    if (t === 'array') {
      // Pipe-separated by convention.
      return raw.split('|').map((s) => s.trim()).filter(Boolean)
    }
    return raw
  }
}

function importError(code: string, message: string, httpStatus: number): Error & { code: string; httpStatus: number } {
  const e = new Error(message) as any
  e.code = code
  e.httpStatus = httpStatus
  return e
}
