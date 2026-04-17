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
  scheduledAt?: string
  startedAt?: string
  completedAt?: string
  duration?: number
  workerId?: string
  result?: any
  error?: string
  module?: string
  referenceModel?: string
  referenceId?: string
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

  // Submit a job to the queue (convenience method)
  static async enqueue(options: {
    name: string
    jobType: string
    payload: any
    queue?: string
    priority?: number
    maxAttempts?: number
    scheduledAt?: string
    targetModel?: string
    targetAction?: string
    module?: string
    referenceModel?: string
    referenceId?: string
  }): Promise<any> {
    return QueueJob.create({
      name: options.name,
      queue: options.queue || 'default',
      jobType: options.jobType,
      payload: options.payload,
      status: 'pending',
      priority: options.priority ?? 10,
      maxAttempts: options.maxAttempts ?? 3,
      scheduledAt: options.scheduledAt || null,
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

    const jobs = await this.pickupJobs(slotsAvailable)
    if (jobs.length === 0) return

    // Process jobs concurrently (fire and forget — each job handles its own lifecycle)
    for (const job of jobs) {
      this.processJob(job).catch(err =>
        logger.error(`Unexpected error processing job ${job.id}:`, err)
      )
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
      scheduledAt: row.scheduledat,
      startedAt: row.startedat,
      completedAt: row.completedat,
      duration: row.duration,
      workerId: row.workerid,
      result: row.result,
      error: row.error,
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
      const result = await this.executeJob(job)
      const duration = Date.now() - startTime

      await QueueJob.update(job.id, {
        status: 'completed',
        completedAt: new Date().toISOString(),
        duration,
        result: result || null,
        error: null,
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
      const errorMsg = err.message || String(err)

      const shouldRetry = job.attempts < job.maxAttempts
      const newStatus = shouldRetry ? 'pending' : 'dead'

      await QueueJob.update(job.id, {
        status: newStatus,
        completedAt: new Date().toISOString(),
        duration,
        error: errorMsg,
        // If retrying, schedule for later
        ...(shouldRetry ? {
          scheduledAt: new Date(Date.now() + job.retryDelay * job.attempts).toISOString(),
          startedAt: null,
          workerId: null,
        } : {}),
      })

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
        logger.warn(`Job "${job.name}" failed (attempt ${job.attempts}/${job.maxAttempts}), will retry: ${errorMsg}`)
      } else {
        logger.error(`Job "${job.name}" dead after ${job.maxAttempts} attempts: ${errorMsg}`)
      }
    } finally {
      this.activeJobs--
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
