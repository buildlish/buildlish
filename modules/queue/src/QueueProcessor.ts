import { db, logger } from '@buildlish/core'
import { QueueJob } from '../models/QueueJob.model'
import { QueueWorker } from '../models/QueueWorker.model'
import os from 'os'

interface JobRecord {
  id: string
  name: string
  queue: string
  jobType: string
  payload: any
  targetModel?: string
  targetAction?: string
  status: string
  priority: number
  attempts: number
  maxAttempts: number
  retryDelay: number
  backoffStrategy?: 'fixed' | 'linear' | 'exponential'
  backoffJitter?: boolean
  scheduledAt?: string
  nextAttemptAt?: string
  startedAt?: string
  completedAt?: string
  timeoutMs?: number | null
  idempotencyKey?: string | null
  idempotencyWindowSec?: number
  dependsOn?: string[] | null
  duration?: number
  workerId?: string
  result?: any
  error?: string
  attemptHistory?: Array<{ attempt: number; at: string; durationMs?: number; error?: string; workerId?: string }>
  module?: string
  referenceModel?: string
  referenceId?: string
}

interface AttemptRecord {
  attempt: number
  at: string
  durationMs?: number
  error?: string
  workerId?: string
}

/**
 * Compute the wall-clock for the next retry, given how many attempts
 * have already been spent. Strategies match common job-queue libs:
 *
 *   fixed:       base
 *   linear:      base × attempts
 *   exponential: base × 2^(attempts - 1)   (the default)
 *
 * Jitter (±25%) is added by default — without it, every retry of a
 * failing batch reschedules to the same instant and produces a
 * thundering herd against whatever downstream just rejected them.
 */
function computeNextAttemptAt(opts: {
  baseDelay: number
  attemptsSoFar: number    // 1, 2, 3, ...
  strategy: 'fixed' | 'linear' | 'exponential'
  jitter: boolean
}): string {
  let delay = opts.baseDelay
  switch (opts.strategy) {
    case 'fixed':
      delay = opts.baseDelay
      break
    case 'linear':
      delay = opts.baseDelay * Math.max(1, opts.attemptsSoFar)
      break
    case 'exponential':
      delay = opts.baseDelay * Math.pow(2, Math.max(0, opts.attemptsSoFar - 1))
      break
  }
  if (opts.jitter) {
    const factor = 0.75 + Math.random() * 0.5  // 0.75 .. 1.25
    delay = Math.round(delay * factor)
  }
  // Cap at 1 day so a runaway backoff doesn't disappear into the
  // future. An operator can always manually requeue past this.
  delay = Math.min(delay, 24 * 60 * 60 * 1000)
  return new Date(Date.now() + delay).toISOString()
}

// Custom job handler function type
type JobHandler = (job: JobRecord) => Promise<any>

/**
 * QueueProcessor — DB-based async job processor using PostgreSQL SKIP LOCKED.
 *
 * Jobs are picked up atomically using SELECT ... FOR UPDATE SKIP LOCKED,
 * ensuring safe concurrent processing across multiple workers.
 * No Redis dependency — works with just PostgreSQL.
 */
export class QueueProcessor {
  private static gatewayUrl: string
  private static internalSecret: string | undefined
  private static started = false
  private static pollInterval: ReturnType<typeof setInterval> | null = null
  private static heartbeatInterval: ReturnType<typeof setInterval> | null = null
  private static workerId: string | null = null
  private static workerRecordId: string | null = null
  private static concurrency = 5
  private static activeJobs = 0
  private static handlers = new Map<string, JobHandler>()
  private static queues: string[] = ['default']
  private static pollMs = 2000  // Poll every 2s

  static async start(options: {
    gatewayUrl: string
    internalSecret?: string
    concurrency?: number
    queues?: string[]
    pollMs?: number
  }): Promise<void> {
    if (this.started) return

    this.gatewayUrl = options.gatewayUrl
    this.internalSecret = options.internalSecret
    if (options.concurrency) this.concurrency = options.concurrency
    if (options.queues) this.queues = options.queues
    if (options.pollMs) this.pollMs = options.pollMs

    // Register this worker
    this.workerId = `worker-${os.hostname()}-${process.pid}`
    const worker = await QueueWorker.create({
      name: this.workerId,
      queues: this.queues,
      status: 'idle',
      lastHeartbeat: new Date().toISOString(),
      hostname: os.hostname(),
      pid: process.pid,
    })
    this.workerRecordId = (worker as any).id

    logger.info(`QueueProcessor starting: ${this.workerId} (concurrency=${this.concurrency}, queues=${this.queues.join(',')})`)

    // Poll for new jobs
    this.pollInterval = setInterval(() => {
      this.poll().catch(err => logger.error('QueueProcessor poll error:', err))
    }, this.pollMs)

    // Heartbeat every 30s
    this.heartbeatInterval = setInterval(() => {
      this.heartbeat().catch(() => {})
    }, 30_000)

    // Initial poll
    await this.poll()

    this.started = true
    logger.info('QueueProcessor started')
  }

  // Register a custom job handler for a specific jobType
  static registerHandler(jobType: string, handler: JobHandler): void {
    this.handlers.set(jobType, handler)
    logger.info(`Registered job handler: ${jobType}`)
  }

  /**
   * Submit a job to the queue.
   *
   * Idempotency: if `idempotencyKey` is supplied and a row already
   * exists with the same key whose `created_at` is within
   * `idempotencyWindowSec`, that existing row is returned and NO
   * new row is created. This is the safe-retry primitive — callers
   * can re-fire `enqueue()` on a network error without risking
   * duplicate side effects. Pick a key derived from the operation's
   * stable inputs (e.g. `"send-invoice:${invoiceId}:v1"`).
   *
   * Dependencies: pass `dependsOn: [parentJobIds...]` to hold the
   * job in 'blocked' until every parent reaches 'completed'. The
   * picker promotes blocked → pending on each poll once deps clear.
   * A parent that ends 'failed' or 'dead' causes the child to be
   * marked 'cancelled' (it would never run anyway).
   */
  static async enqueue(options: {
    name: string
    jobType: string
    payload: any
    queue?: string
    priority?: number
    maxAttempts?: number
    retryDelay?: number
    backoffStrategy?: 'fixed' | 'linear' | 'exponential'
    backoffJitter?: boolean
    timeoutMs?: number
    scheduledAt?: string
    idempotencyKey?: string
    idempotencyWindowSec?: number
    dependsOn?: string[]
    targetModel?: string
    targetAction?: string
    module?: string
    referenceModel?: string
    referenceId?: string
  }): Promise<any> {
    // ── Idempotency check ─────────────────────────────────────────
    // Skip when no key — every call creates a new row, matches old
    // behaviour. With a key, look back over `windowSec` and return
    // any matching row regardless of status (so a completed-but-then-
    // retried call doesn't double-execute).
    if (options.idempotencyKey) {
      const windowSec = options.idempotencyWindowSec ?? 86400
      const cutoff = new Date(Date.now() - windowSec * 1000).toISOString()
      const existing: any[] = await db
        .query(
          `SELECT id, status, created_at FROM queue_jobs
            WHERE idempotencykey = $1 AND created_at >= $2
            ORDER BY created_at DESC LIMIT 1`,
          [options.idempotencyKey, cutoff],
        )
        .then((r) => r.rows)
        .catch(() => [])
      if (existing.length > 0) {
        logger.debug(`[queue] idempotency hit for "${options.idempotencyKey}" → reusing job ${existing[0].id} (${existing[0].status})`)
        return existing[0]
      }
    }

    const hasDeps = Array.isArray(options.dependsOn) && options.dependsOn.length > 0
    return QueueJob.create({
      name: options.name,
      queue: options.queue || 'default',
      jobType: options.jobType,
      payload: options.payload,
      // Jobs with declared deps start blocked; picker promotes them.
      status: hasDeps ? 'blocked' : 'pending',
      priority: options.priority ?? 10,
      maxAttempts: options.maxAttempts ?? 3,
      retryDelay: options.retryDelay ?? 5000,
      backoffStrategy: options.backoffStrategy ?? 'exponential',
      backoffJitter: options.backoffJitter !== false,
      timeoutMs: options.timeoutMs ?? null,
      scheduledAt: options.scheduledAt || null,
      idempotencyKey: options.idempotencyKey ?? null,
      idempotencyWindowSec: options.idempotencyWindowSec ?? 86400,
      dependsOn: hasDeps ? options.dependsOn : null,
      targetModel: options.targetModel,
      targetAction: options.targetAction,
      module: options.module,
      referenceModel: options.referenceModel,
      referenceId: options.referenceId,
    })
  }

  // Poll for available jobs and process them
  private static async poll(): Promise<void> {
    // Don't exceed concurrency limit
    const slotsAvailable = this.concurrency - this.activeJobs
    if (slotsAvailable <= 0) return

    // Promote any blocked jobs whose deps have cleared. Cheap (single
    // UPDATE…WHERE id IN…) and runs before the pickup so newly-ready
    // jobs are eligible immediately.
    await this.promoteBlockedJobs().catch((err) =>
      logger.warn(`Blocked-job promotion failed: ${err?.message || err}`),
    )

    const jobs = await this.pickupJobs(slotsAvailable)
    if (jobs.length === 0) return

    // Process jobs concurrently (fire and forget — each job handles its own lifecycle)
    for (const job of jobs) {
      this.processJob(job).catch(err =>
        logger.error(`Unexpected error processing job ${job.id}:`, err)
      )
    }
  }

  /**
   * Move blocked jobs to pending once every entry in dependsOn has
   * reached 'completed'. A failed/dead/cancelled dep cancels the
   * child instead — chasing a parent that can never succeed wastes
   * worker slots and confuses operators.
   */
  private static async promoteBlockedJobs(): Promise<void> {
    // Pull blocked jobs in batches. Worst-case query cost is bounded
    // by the count of currently-blocked rows (typically small).
    const blocked = await db
      .query(
        `SELECT id, dependson FROM queue_jobs WHERE status = 'blocked' LIMIT 500`,
      )
      .then((r) => r.rows)
      .catch(() => [])

    for (const row of blocked) {
      const deps: string[] = Array.isArray(row.dependson) ? row.dependson : []
      if (deps.length === 0) {
        // No deps but stuck blocked — recover.
        await db.execute(`UPDATE queue_jobs SET status='pending' WHERE id=$1`, [row.id])
        continue
      }
      const depRows = await db
        .query(
          `SELECT id, status FROM queue_jobs WHERE id = ANY($1::uuid[])`,
          [deps],
        )
        .then((r) => r.rows)
        .catch(() => [])
      if (depRows.length === 0) continue

      const anyTerminalFailed = depRows.some((d: any) => d.status === 'failed' || d.status === 'dead' || d.status === 'cancelled')
      if (anyTerminalFailed) {
        await db.execute(
          `UPDATE queue_jobs
            SET status='cancelled',
                error='parent job failed; child cancelled by dependency policy',
                completedat=NOW()
            WHERE id=$1`,
          [row.id],
        )
        continue
      }
      const allCompleted = depRows.length === deps.length && depRows.every((d: any) => d.status === 'completed')
      if (allCompleted) {
        await db.execute(`UPDATE queue_jobs SET status='pending' WHERE id=$1`, [row.id])
      }
    }
  }

  // Atomically claim pending jobs using SKIP LOCKED
  private static async pickupJobs(limit: number): Promise<JobRecord[]> {
    const queuePlaceholders = this.queues.map((_, i) => `$${i + 1}`).join(', ')
    const nowParam = `$${this.queues.length + 1}`
    const limitParam = `$${this.queues.length + 2}`
    const workerParam = `$${this.queues.length + 3}`

    // SELECT ... FOR UPDATE SKIP LOCKED ensures no two workers pick the same job
    // PostgreSQL lowercases unquoted identifiers, so camelCase schema fields
    // become all-lowercase columns: scheduledAt → scheduledat, workerId → workerid
    // Two time gates: scheduledAt (first-run schedule) AND
    // nextAttemptAt (set by the retry path). Either being null means
    // "no constraint"; both being set means the LATER of the two
    // wins. ORDER BY priority then created_at keeps high-priority +
    // older jobs first within the eligible set.
    const sql = `
      UPDATE queue_jobs
      SET status = 'processing',
          startedat = NOW(),
          workerid = ${workerParam},
          attempts = attempts + 1
      WHERE id IN (
        SELECT id FROM queue_jobs
        WHERE status = 'pending'
          AND queue IN (${queuePlaceholders})
          AND (scheduledat IS NULL OR scheduledat <= ${nowParam})
          AND (nextattemptat IS NULL OR nextattemptat <= ${nowParam})
        ORDER BY priority ASC, created_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT ${limitParam}
      )
      RETURNING *
    `

    try {
      const result = await db.query(
        sql,
        [...this.queues, new Date().toISOString(), limit, this.workerId]
      )
      return result.rows.map(row => this.mapRow(row))
    } catch (err: any) {
      logger.error(`Job pickup query failed: ${err.message}`)
      return []
    }
  }

  // Map DB row to JobRecord
  // PostgreSQL lowercases unquoted columns: scheduledAt → scheduledat
  private static mapRow(row: any): JobRecord {
    return {
      id: row.id,
      name: row.name,
      queue: row.queue,
      jobType: row.jobtype,
      payload: row.payload,
      targetModel: row.targetmodel,
      targetAction: row.targetaction,
      status: row.status,
      priority: row.priority,
      attempts: row.attempts,
      maxAttempts: row.maxattempts,
      retryDelay: row.retrydelay,
      backoffStrategy: row.backoffstrategy,
      backoffJitter: row.backoffjitter,
      scheduledAt: row.scheduledat,
      nextAttemptAt: row.nextattemptat,
      startedAt: row.startedat,
      completedAt: row.completedat,
      timeoutMs: row.timeoutms,
      idempotencyKey: row.idempotencykey,
      idempotencyWindowSec: row.idempotencywindowsec,
      dependsOn: Array.isArray(row.dependson) ? row.dependson : null,
      duration: row.duration,
      workerId: row.workerid,
      result: row.result,
      error: row.error,
      attemptHistory: Array.isArray(row.attempthistory) ? row.attempthistory : [],
      module: row.module,
      referenceModel: row.referencemodel,
      referenceId: row.referenceid,
    }
  }

  // Process a single job
  private static async processJob(job: JobRecord): Promise<void> {
    this.activeJobs++

    // Update worker status
    if (this.workerRecordId) {
      await QueueWorker.update(this.workerRecordId, {
        status: 'active',
        currentJobId: job.id,
      }).catch(() => {})
    }

    const startTime = Date.now()

    try {
      logger.info(`Processing job "${job.name}" [${job.jobType}] (attempt ${job.attempts}/${job.maxAttempts})`)
      // Enforce per-job timeout via Promise.race. The losing side
      // (executeJob) keeps running in the background until it
      // naturally settles — Node has no kill-task primitive for
      // arbitrary async — but the worker slot is freed immediately
      // so the queue stays unblocked. Handlers that hold finite
      // resources should accept an AbortSignal in a follow-up.
      const result = await this.runWithTimeout(job)
      const duration = Date.now() - startTime

      await QueueJob.update(job.id, {
        status: 'completed',
        completedAt: new Date().toISOString(),
        duration,
        result: result ?? null,
        error: null,
        // Wipe attempt history on success — keep the table small.
        // Failed/dead jobs retain history for triage.
        attemptHistory: [],
        nextAttemptAt: null,
      })

      // Update worker stats
      if (this.workerRecordId) {
        const worker = await QueueWorker.findById(this.workerRecordId) as any
        await QueueWorker.update(this.workerRecordId, {
          processedCount: (worker?.processedCount || 0) + 1,
          currentJobId: null,
          status: 'idle',
        }).catch(() => {})
      }

      logger.info(`Job "${job.name}" completed in ${duration}ms`)
    } catch (err: any) {
      const duration = Date.now() - startTime
      const errorMsg = err?.message || String(err)
      const isTimeout = err?.name === 'QueueTimeoutError'

      const shouldRetry = job.attempts < job.maxAttempts
      const newStatus = shouldRetry ? 'pending' : 'dead'

      // Append to attempt history so an operator can read the full
      // retry trail rather than only the latest error.
      const history: AttemptRecord[] = Array.isArray(job.attemptHistory) ? [...job.attemptHistory] : []
      history.push({
        attempt: job.attempts,
        at: new Date().toISOString(),
        durationMs: duration,
        error: isTimeout ? `[timeout after ${job.timeoutMs}ms] ${errorMsg}` : errorMsg,
        workerId: this.workerId ?? undefined,
      })
      // Cap to maxAttempts entries — the most recent N are what
      // matters; older are noise once the job has cycled.
      const cappedHistory = history.slice(-Math.max(job.maxAttempts, 1))

      const updates: Record<string, any> = {
        status: newStatus,
        completedAt: shouldRetry ? null : new Date().toISOString(),
        duration,
        error: errorMsg,
        attemptHistory: cappedHistory,
      }

      if (shouldRetry) {
        updates.nextAttemptAt = computeNextAttemptAt({
          baseDelay: job.retryDelay,
          attemptsSoFar: job.attempts,
          strategy: job.backoffStrategy || 'exponential',
          jitter: job.backoffJitter !== false,
        })
        updates.startedAt = null
        updates.workerId = null
      }

      await QueueJob.update(job.id, updates)

      // Update worker stats
      if (this.workerRecordId) {
        const worker = await QueueWorker.findById(this.workerRecordId) as any
        await QueueWorker.update(this.workerRecordId, {
          failedCount: (worker?.failedCount || 0) + 1,
          currentJobId: null,
          status: 'idle',
        }).catch(() => {})
      }

      if (shouldRetry) {
        logger.warn(`Job "${job.name}" failed (attempt ${job.attempts}/${job.maxAttempts}), retry at ${updates.nextAttemptAt}: ${errorMsg}`)
      } else {
        logger.error(`Job "${job.name}" DEAD after ${job.maxAttempts} attempts: ${errorMsg}`)
      }
    } finally {
      this.activeJobs--
    }
  }

  /**
   * Race the handler against the job's `timeoutMs`. Returns the
   * handler's resolved value or rejects with a QueueTimeoutError.
   * Falls through to the handler directly when no timeout is set.
   */
  private static async runWithTimeout(job: JobRecord): Promise<any> {
    const t = job.timeoutMs
    if (!t || t <= 0) return this.executeJob(job)

    let timer: ReturnType<typeof setTimeout> | null = null
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const e: any = new Error(`job exceeded timeoutMs=${t}`)
        e.name = 'QueueTimeoutError'
        reject(e)
      }, t)
    })
    try {
      return await Promise.race([this.executeJob(job), timeoutPromise])
    } finally {
      if (timer) clearTimeout(timer)
    }
  }

  // Route job to the right executor
  private static async executeJob(job: JobRecord): Promise<any> {
    // Check for custom handlers first
    const handler = this.handlers.get(job.jobType)
    if (handler) {
      return handler(job)
    }

    // Built-in job types
    switch (job.jobType) {
      case 'server_action':
        return this.executeServerAction(job)
      case 'email':
        return this.executeEmail(job)
      case 'webhook':
        return this.executeWebhook(job)
      case 'report':
        return this.executeReport(job)
      default:
        throw new Error(`No handler registered for job type: ${job.jobType}`)
    }
  }

  // Call POST /api/v1/{model}/action/{method} on the gateway
  private static async executeServerAction(job: JobRecord): Promise<any> {
    const model = job.targetModel || job.payload?.targetModel
    const action = job.targetAction || job.payload?.targetAction
    if (!model || !action) {
      throw new Error('server_action requires targetModel and targetAction')
    }

    const url = `${this.gatewayUrl}/api/v1/${model.toLowerCase()}/action/${action}`
    const headers: Record<string, string> = { 'content-type': 'application/json' }
    if (this.internalSecret) headers['x-internal-secret'] = this.internalSecret
    headers['x-user-id'] = job.payload?.userId || '00000000-0000-0000-0000-000000000000'
    headers['x-tenant-id'] = job.payload?.tenantId || '00000000-0000-0000-0000-000000000000'

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ids: job.payload?.ids || [],
        params: job.payload?.params || {},
      }),
    })

    if (!res.ok) {
      const body = await res.text()
      throw new Error(`Server action failed (${res.status}): ${body}`)
    }
    return res.json()
  }

  // Send email via gateway's mail endpoint (or direct SMTP)
  private static async executeEmail(job: JobRecord): Promise<any> {
    const { to, subject, body, cc, bcc, from, html } = job.payload || {}
    if (!to || !subject) {
      throw new Error('email job requires payload.to and payload.subject')
    }

    // Route through gateway's mail API
    const url = `${this.gatewayUrl}/api/v1/mail_messages/action/sendEmail`
    const headers: Record<string, string> = { 'content-type': 'application/json' }
    if (this.internalSecret) headers['x-internal-secret'] = this.internalSecret
    headers['x-user-id'] = '00000000-0000-0000-0000-000000000000'
    headers['x-tenant-id'] = '00000000-0000-0000-0000-000000000000'

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ids: [],
        params: { to, subject, body: body || html, cc, bcc, from },
      }),
    })

    if (!res.ok) {
      const text = await res.text()
      throw new Error(`Email send failed (${res.status}): ${text}`)
    }
    return { sent: true, to, subject }
  }

  // POST to an external webhook URL
  private static async executeWebhook(job: JobRecord): Promise<any> {
    const { url, method, headers: customHeaders, data } = job.payload || {}
    if (!url) throw new Error('webhook job requires payload.url')

    const httpMethod = (method || 'POST').toUpperCase()
    const fetchOpts: RequestInit = {
      method: httpMethod,
      headers: {
        'content-type': 'application/json',
        ...(customHeaders || {}),
      },
    }
    // Only add body for methods that support it
    if (!['GET', 'HEAD'].includes(httpMethod)) {
      fetchOpts.body = JSON.stringify(data || job.payload)
    }

    const res = await fetch(url, fetchOpts)

    return { status: res.status, ok: res.ok }
  }

  // Generate a report via the print API
  private static async executeReport(job: JobRecord): Promise<any> {
    const { model, templateId, recordIds, format } = job.payload || {}
    if (!model || !templateId) {
      throw new Error('report job requires payload.model and payload.templateId')
    }

    const url = `${this.gatewayUrl}/api/v1/${model}/print`
    const headers: Record<string, string> = { 'content-type': 'application/json' }
    if (this.internalSecret) headers['x-internal-secret'] = this.internalSecret
    headers['x-user-id'] = job.payload?.userId || '00000000-0000-0000-0000-000000000000'
    headers['x-tenant-id'] = job.payload?.tenantId || '00000000-0000-0000-0000-000000000000'

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        templateId,
        ids: recordIds || [],
        format: format || 'pdf',
      }),
    })

    if (!res.ok) {
      const text = await res.text()
      throw new Error(`Report generation failed (${res.status}): ${text}`)
    }
    return { generated: true, model, templateId, format: format || 'pdf' }
  }

  // Worker heartbeat
  private static async heartbeat(): Promise<void> {
    if (!this.workerRecordId) return
    await QueueWorker.update(this.workerRecordId, {
      lastHeartbeat: new Date().toISOString(),
    }).catch(() => {})
  }

  // Get queue statistics
  static async getStats(): Promise<Record<string, any>> {
    const sql = `
      SELECT
        status,
        COUNT(*)::int as count,
        AVG(duration)::int as "avgDurationMs"
      FROM queue_jobs
      GROUP BY status
    `
    const result = await db.query(sql)
    const byStatus: Record<string, any> = {}
    for (const row of result.rows) {
      byStatus[row.status] = {
        count: row.count,
        avgDurationMs: row.avgDurationMs,
      }
    }

    return {
      statuses: byStatus,
      activeWorkers: this.activeJobs,
      concurrency: this.concurrency,
      workerId: this.workerId,
    }
  }

  static async shutdown(): Promise<void> {
    if (this.pollInterval) {
      clearInterval(this.pollInterval)
      this.pollInterval = null
    }
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval)
      this.heartbeatInterval = null
    }

    // Mark worker as stopped
    if (this.workerRecordId) {
      await QueueWorker.update(this.workerRecordId, { status: 'stopped' }).catch(() => {})
    }

    this.started = false
    logger.info('QueueProcessor stopped')
  }
}
