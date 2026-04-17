import { logger } from '@buildlish/core'
import { CronJob } from '../models/CronJob.model'
import { CronJobLog } from '../models/CronJobLog.model'

interface CronJobRecord {
  id: string
  name: string
  code: string
  schedule: string
  jobType: string
  targetModel?: string
  targetAction?: string
  targetUrl?: string
  httpMethod?: string
  headers?: Record<string, string>
  params?: Record<string, any>
  enabled: boolean
  priority: number
  timeout: number
  maxRetries: number
  lastRunAt?: string
  lastStatus: string
  lastError?: string
  runCount: number
  failCount: number
}

interface CronLogRecord {
  id: string
  cronJobId: string
  startedAt: string
  completedAt?: string
  duration?: number
  status: string
  result?: any
  error?: string
  triggeredBy: string
}

/**
 * CronRunner — lightweight cron scheduler using setInterval + cron expression matching.
 *
 * Checks every 60s which jobs are due based on their cron expression.
 * No Redis dependency — works standalone.
 */
export class CronRunner {
  private static gatewayUrl: string
  private static internalSecret: string | undefined
  private static started = false
  private static tickInterval: ReturnType<typeof setInterval> | null = null

  static async start(gatewayUrl: string, internalSecret?: string): Promise<void> {
    if (this.started) return
    this.gatewayUrl = gatewayUrl
    this.internalSecret = internalSecret

    logger.info('Starting CronRunner...')

    // Tick every 60 seconds — check which jobs are due
    this.tickInterval = setInterval(() => {
      this.tick().catch(err => logger.error('CronRunner tick error:', err))
    }, 60_000)

    // Run an initial tick immediately
    await this.tick()

    this.started = true
    logger.info('CronRunner started (60s tick interval)')
  }

  /** Every tick: load enabled jobs, check if their cron matches current minute, execute if due */
  private static async tick(): Promise<void> {
    const now = new Date()
    const jobs = await CronJob.findAll<CronJobRecord>({
      where: { enabled: true },
      orderBy: ['priority'],
    })

    for (const job of jobs) {
      try {
        if (this.cronMatches(job.schedule, now)) {
          logger.info(`Cron tick: executing "${job.name}" [${job.schedule}]`)
          this.processJob(job.id, 'schedule').catch(err =>
            logger.error(`Job "${job.name}" failed:`, err)
          )
        }
      } catch (err: any) {
        logger.error(`Cron tick error for "${job.name}": ${err.message}`)
      }
    }
  }

  /** Sync jobs — reload and log what's scheduled */
  static async syncJobs(): Promise<void> {
    const jobs = await CronJob.findAll<CronJobRecord>({
      where: { enabled: true },
      orderBy: ['priority'],
    })

    for (const job of jobs) {
      logger.info(`  Scheduled: ${job.name} [${job.schedule}]`)
    }
    logger.info(`Synced ${jobs.length} cron job(s)`)
  }

  /** Execute a single job (called by tick or manually) */
  static async processJob(cronJobId: string, triggeredBy: 'schedule' | 'manual' = 'schedule'): Promise<void> {
    const cronJob = await CronJob.findById<CronJobRecord>(cronJobId)
    if (!cronJob) {
      logger.warn(`CronJob ${cronJobId} not found, skipping`)
      return
    }

    // Create log entry
    const log = await CronJobLog.create<CronLogRecord>({
      cronJobId: cronJob.id,
      startedAt: new Date().toISOString(),
      status: 'running',
      triggeredBy,
    })

    // Mark job as running
    await CronJob.update(cronJob.id, {
      lastStatus: 'running',
      lastRunAt: new Date().toISOString(),
    })

    const startTime = Date.now()

    try {
      const result = await this.executeJob(cronJob)
      const duration = Date.now() - startTime

      await CronJobLog.update(log.id, {
        status: 'success',
        completedAt: new Date().toISOString(),
        duration,
        result: result || null,
      })

      await CronJob.update(cronJob.id, {
        lastStatus: 'success',
        lastError: null,
        runCount: (cronJob.runCount || 0) + 1,
      })

      logger.info(`Job "${cronJob.name}" completed in ${duration}ms`)
    } catch (err: any) {
      const duration = Date.now() - startTime
      const errorMsg = err.message || String(err)

      await CronJobLog.update(log.id, {
        status: duration >= (cronJob.timeout || 30000) ? 'timeout' : 'failed',
        completedAt: new Date().toISOString(),
        duration,
        error: errorMsg,
      })

      await CronJob.update(cronJob.id, {
        lastStatus: 'failed',
        lastError: errorMsg,
        runCount: (cronJob.runCount || 0) + 1,
        failCount: (cronJob.failCount || 0) + 1,
      })

      logger.error(`Job "${cronJob.name}" failed after ${duration}ms: ${errorMsg}`)
    }
  }

  /** Execute the actual job action based on jobType */
  static async executeJob(cronJob: CronJobRecord): Promise<any> {
    const timeout = cronJob.timeout || 30000
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeout)

    try {
      switch (cronJob.jobType) {
        case 'server_action':
          return await this.executeServerAction(cronJob, controller.signal)
        case 'api_call':
          return await this.executeApiCall(cronJob, controller.signal)
        case 'webhook':
          return await this.executeWebhook(cronJob, controller.signal)
        default:
          throw new Error(`Unknown job type: ${cronJob.jobType}`)
      }
    } finally {
      clearTimeout(timer)
    }
  }

  /** Call POST /api/v1/{model}/action/{method} on the gateway */
  private static async executeServerAction(cronJob: CronJobRecord, signal: AbortSignal): Promise<any> {
    if (!cronJob.targetModel || !cronJob.targetAction) {
      throw new Error('server_action requires targetModel and targetAction')
    }

    const model = cronJob.targetModel.toLowerCase()
    const url = `${this.gatewayUrl}/api/v1/${model}/action/${cronJob.targetAction}`

    const headers: Record<string, string> = { 'content-type': 'application/json' }
    if (this.internalSecret) headers['x-internal-secret'] = this.internalSecret
    headers['x-user-id'] = '00000000-0000-0000-0000-000000000000'
    headers['x-tenant-id'] = '00000000-0000-0000-0000-000000000000'

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ids: [], params: cronJob.params || {} }),
      signal,
    })

    if (!res.ok) {
      const body = await res.text()
      throw new Error(`Server action failed (${res.status}): ${body}`)
    }
    return await res.json()
  }

  /** Call an arbitrary HTTP endpoint */
  private static async executeApiCall(cronJob: CronJobRecord, signal: AbortSignal): Promise<any> {
    if (!cronJob.targetUrl) throw new Error('api_call requires targetUrl')

    const headers: Record<string, string> = {
      'content-type': 'application/json',
      ...(cronJob.headers || {}),
    }
    if (this.internalSecret) headers['x-internal-secret'] = this.internalSecret

    const method = cronJob.httpMethod || 'GET'
    const fetchOpts: RequestInit = { method, headers, signal }

    if (['POST', 'PUT', 'PATCH'].includes(method) && cronJob.params) {
      fetchOpts.body = JSON.stringify(cronJob.params)
    }

    const res = await fetch(cronJob.targetUrl, fetchOpts)
    if (!res.ok) {
      const body = await res.text()
      throw new Error(`API call failed (${res.status}): ${body}`)
    }

    const ct = res.headers.get('content-type') || ''
    return ct.includes('json') ? await res.json() : { text: await res.text() }
  }

  /** POST to an external webhook URL */
  private static async executeWebhook(cronJob: CronJobRecord, signal: AbortSignal): Promise<any> {
    if (!cronJob.targetUrl) throw new Error('webhook requires targetUrl')

    const res = await fetch(cronJob.targetUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(cronJob.headers || {}) },
      body: JSON.stringify({
        event: 'cron.execute',
        job: cronJob.code,
        timestamp: new Date().toISOString(),
        payload: cronJob.params || {},
      }),
      signal,
    })

    return { status: res.status, ok: res.ok }
  }

  // Simple cron expression matcher.
  // Supports: * (any), number, comma-separated, ranges (1-5), steps (*/5)
  // Format: minute hour day_of_month month day_of_week
  static cronMatches(expression: string, date: Date): boolean {
    const parts = expression.trim().split(/\s+/)
    if (parts.length < 5) return false

    const fields = [
      date.getMinutes(),   // 0-59
      date.getHours(),     // 0-23
      date.getDate(),      // 1-31
      date.getMonth() + 1, // 1-12
      date.getDay(),       // 0-6 (Sunday=0)
    ]

    for (let i = 0; i < 5; i++) {
      if (!this.fieldMatches(parts[i], fields[i])) return false
    }
    return true
  }

  private static fieldMatches(pattern: string, value: number): boolean {
    if (pattern === '*') return true

    // Comma-separated: "1,5,10"
    if (pattern.includes(',')) {
      return pattern.split(',').some(p => this.fieldMatches(p.trim(), value))
    }

    // Step: "*/5" or "1-10/2"
    if (pattern.includes('/')) {
      const [range, stepStr] = pattern.split('/')
      const step = parseInt(stepStr, 10)
      if (range === '*') return value % step === 0
      const [start] = range.split('-').map(Number)
      return value >= start && (value - start) % step === 0
    }

    // Range: "1-5"
    if (pattern.includes('-')) {
      const [min, max] = pattern.split('-').map(Number)
      return value >= min && value <= max
    }

    // Exact number
    return parseInt(pattern, 10) === value
  }

  static async shutdown(): Promise<void> {
    if (this.tickInterval) {
      clearInterval(this.tickInterval)
      this.tickInterval = null
    }
    this.started = false
    logger.info('CronRunner stopped')
  }
}
