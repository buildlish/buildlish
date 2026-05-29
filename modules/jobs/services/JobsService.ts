import { logger } from '@buildlish/core'
import { QueueJob } from '@buildlish/module-queue'
import { CronJob } from '@buildlish/module-cron'

/**
 * JobsService — the durable-work façade every Buildlish module imports.
 *
 *   import { JobsService } from '@buildlish/module-jobs'
 *
 *   // 1. Define a task once, anywhere — typically in `<module>/jobs/`
 *   export const ingestDocument = JobsService.task<{ docId: string }, { chunks: number }>({
 *     id: 'ai.ingest-document',
 *     module: 'ai',
 *     retry: { maxAttempts: 5, factor: 2 },
 *     run: async ({ docId }) => { ... },
 *   })
 *
 *   // 2. Fire it from anywhere
 *   await ingestDocument.trigger({ docId: 'abc' })
 *
 *   // 3. Or schedule it (idempotent — re-running with same id updates)
 *   JobsService.schedule({
 *     id: 'crm.daily-digest',
 *     cron: '0 9 * * *',
 *     task: dailyDigest,
 *   })
 *
 *
 * ─── System of record vs. executor ───────────────────────────────────
 *
 * The system of record for every job is a row in `queue_jobs` (the
 * QueueJob model from modules/queue). The system of record for every
 * schedule is a row in `cron_jobs` (CronJob from modules/cron). These
 * are visible in the existing admin UIs, are tenant-aware, are audited,
 * and survive process restart.
 *
 * The *executor* is plug-able:
 *
 *   - **trigger** mode (`JOBS_TRIGGER_URL` set): Trigger.dev workers
 *     own execution. We insert the QueueJob row as a paper trail and
 *     fire the call to Trigger.dev; the worker updates the row on
 *     completion via the /api/jobs/callback endpoint.
 *
 *   - **inline** mode (default in dev/test, and when Trigger.dev is
 *     down): the task function runs in-process and we write the result
 *     straight back to the QueueJob row. No durability across restart,
 *     but exact same Postgres rows so modules looking at job history
 *     don't need to know the mode.
 *
 * The existing modules/queue worker (BullMQ-based) ignores
 * `jobType='trigger_task'` rows so the two executors never collide.
 *
 * Env:
 *   JOBS_TRIGGER_URL       e.g. http://trigger:3030      (enables remote mode)
 *   JOBS_TRIGGER_API_KEY   project API key
 *   JOBS_TRIGGER_ENV       'dev' | 'staging' | 'prod'    default 'prod'
 */

export interface TaskOptions<TPayload, TResult> {
  /** Stable id — used as the queue key and idempotency root. */
  id: string
  /** Module that owns this task (used for QueueJob.module column). */
  module?: string
  /** Optional human label for dashboards. */
  description?: string
  /** Retry config. */
  retry?: {
    maxAttempts?: number
    factor?: number
    minTimeoutMs?: number
    maxTimeoutMs?: number
  }
  /** Per-task concurrency cap (1 = serial). */
  concurrencyLimit?: number
  /** Queue name — defaults to 'default' on QueueJob, but a task can
   *  reserve its own (e.g. 'ai' for LLM-heavy work) for isolation. */
  queue?: string
  /** The work itself. Must be idempotent for safe retries. */
  run: (payload: TPayload, ctx: RunContext) => Promise<TResult>
}

export interface RunContext {
  /** Canonical QueueJob.id of this run. */
  runId: string
  /** Attempt number (1-based). */
  attempt: number
  /** Logger scoped to the run. */
  logger: Pick<typeof logger, 'info' | 'warn' | 'error'>
}

export interface TriggerOptions {
  /** Idempotency key — duplicate keys within the window are deduped. */
  idempotencyKey?: string
  /** Delay before first execution (seconds). */
  delaySeconds?: number
  /** Tag for filtering in the dashboard. */
  tags?: string[]
  /** Reference back to the originating record (QueueJob.referenceModel + referenceId). */
  reference?: { model: string; id: string }
  /** Priority — lower runs first. Default 10. */
  priority?: number
}

export interface ScheduleOptions {
  id: string
  cron: string
  task: TaskHandle<unknown, unknown>
  payload?: unknown
  timezone?: string
  /** Human label shown in the cron UI. Defaults to the task id. */
  name?: string
  description?: string
}

export interface TaskHandle<TPayload, TResult> {
  readonly id: string
  /** Fire-and-forget. Returns the QueueJob.id. */
  trigger(payload: TPayload, opts?: TriggerOptions): Promise<{ runId: string }>
  /** Run inline and await the result. Bypasses durability and tracking. */
  invoke(payload: TPayload): Promise<TResult>
}

type Mode = 'trigger' | 'inline'

export class JobsService {
  private static tasks = new Map<string, TaskOptions<unknown, unknown>>()
  private static mode: Mode = process.env.JOBS_TRIGGER_URL ? 'trigger' : 'inline'
  private static config = {
    url: (process.env.JOBS_TRIGGER_URL || '').replace(/\/$/, ''),
    apiKey: process.env.JOBS_TRIGGER_API_KEY || '',
    env: process.env.JOBS_TRIGGER_ENV || 'prod',
  }
  private static modeLogged = false

  /**
   * Replace the runtime trigger config — used after the SecretsService vault
   * has booted so durable-jobs URL/key can come from the central vault rather
   * than env vars. Pass `null` for either field to keep the current value.
   *
   * Returns the effective mode after reconfiguration.
   */
  static reconfigure(opts: { url?: string | null; apiKey?: string | null; env?: string | null }): Mode {
    if (typeof opts.url === 'string') this.config.url = opts.url.replace(/\/$/, '')
    if (typeof opts.apiKey === 'string') this.config.apiKey = opts.apiKey
    if (typeof opts.env === 'string') this.config.env = opts.env
    this.mode = this.config.url ? 'trigger' : 'inline'
    this.modeLogged = false // force a re-log so the new mode is visible
    this.logModeOnce()
    return this.mode
  }

  /**
   * Pull `jobs.trigger.url`, `jobs.trigger.api_key`, `jobs.trigger.env` from
   * the central SecretsService vault and apply them. Best-effort: if the
   * vault isn't available or the secrets aren't set, the env-derived config
   * stays in place. Safe to call multiple times.
   */
  static async reconfigureFromSecrets(ctx: { companyId?: string } = {}): Promise<Mode> {
    try {
      const mod = await import('@buildlish/module-secrets' as never).catch(() => null) as any
      if (!mod?.SecretsService) return this.mode

      const get = (code: string, fallbackEnv: string) =>
        mod.SecretsService.get(code, {
          ...ctx,
          moduleCode: 'jobs',
          asSystem: true,
          fallbackEnv,
        })

      const [url, apiKey, env] = await Promise.all([
        get('jobs.trigger.url', 'JOBS_TRIGGER_URL'),
        get('jobs.trigger.api_key', 'JOBS_TRIGGER_API_KEY'),
        get('jobs.trigger.env', 'JOBS_TRIGGER_ENV'),
      ])

      return this.reconfigure({ url, apiKey, env })
    } catch (err) {
      logger.warn('[jobs] reconfigureFromSecrets failed', err as Error)
      return this.mode
    }
  }

  /**
   * Define + register a task. Returns the handle modules call to fire
   * it later. Idempotent — re-registering by id is a no-op replace.
   */
  static task<TPayload, TResult>(opts: TaskOptions<TPayload, TResult>): TaskHandle<TPayload, TResult> {
    this.tasks.set(opts.id, opts as TaskOptions<unknown, unknown>)
    this.logModeOnce()
    return {
      id: opts.id,
      trigger: (payload, options) => this.trigger(opts.id, payload, options),
      invoke: (payload) => this.runInline(opts, payload, { skipPersist: true }).then((r) => r.result),
    }
  }

  /**
   * Register a cron schedule. Idempotent on `id` — re-running with the
   * same id updates the CronJob row.
   *
   * The existing CronRunner (modules/cron) is one possible executor;
   * if JOBS_TRIGGER_URL is set, Trigger.dev's scheduler also picks up
   * this id. To avoid double-fire, the CronRunner is configured at the
   * cluster level to skip rows where `module='jobs:trigger'`.
   */
  static async schedule(opts: ScheduleOptions): Promise<void> {
    this.logModeOnce()
    const existing: any = (await (CronJob as any).findAll({
      where: { code: opts.id },
      limit: 1,
    }))?.[0]
    const payload = {
      name: opts.name || opts.task.id,
      code: opts.id,
      description: opts.description,
      schedule: opts.cron,
      jobType: 'server_action',
      targetModel: '__buildlish_jobs__',
      targetAction: opts.task.id,
      params: opts.payload ?? null,
      enabled: true,
      lastStatus: existing ? existing.lastStatus : 'never_run',
    } as Record<string, unknown>
    if (existing) {
      await (CronJob as any).update(existing.id, payload)
    } else {
      await (CronJob as any).create(payload)
    }
    if (this.mode === 'trigger') {
      void this.postScheduleHint(opts).catch((err) => {
        logger.warn(`[jobs] failed to sync schedule "${opts.id}" to Trigger.dev`, err as Error)
      })
    }
  }

  /**
   * Trigger a task by id. Inserts a QueueJob row (system of record),
   * then dispatches to the configured executor.
   */
  static async trigger(taskId: string, payload: unknown, options?: TriggerOptions): Promise<{ runId: string }> {
    const task = this.tasks.get(taskId)
    if (!task && this.mode === 'inline') {
      throw new Error(`[jobs] no inline task registered with id "${taskId}"`)
    }

    // 1. Insert the canonical QueueJob row.
    const job: any = await (QueueJob as any).create({
      name: taskId,
      queue: task?.queue || 'default',
      jobType: this.mode === 'trigger' ? 'custom' : 'custom',
      payload: payload ?? {},
      targetModel: '__buildlish_jobs__',
      targetAction: taskId,
      status: 'pending',
      priority: options?.priority ?? 10,
      maxAttempts: task?.retry?.maxAttempts ?? 3,
      scheduledAt: options?.delaySeconds
        ? new Date(Date.now() + options.delaySeconds * 1000).toISOString()
        : null,
      module: task?.module || 'jobs',
      referenceModel: options?.reference?.model,
      referenceId: options?.reference?.id,
    })
    const runId: string = String(job.id)

    // 2. Dispatch.
    if (this.mode === 'inline') {
      // Run inline; update the same QueueJob row when done.
      void this.runInlineAndPersist(task!, payload, runId)
      return { runId }
    }

    // Remote: POST to Trigger.dev.
    try {
      const res = await fetch(`${this.config.url}/api/v1/tasks/${encodeURIComponent(taskId)}/trigger`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
          'X-Trigger-Env': this.config.env,
        },
        body: JSON.stringify({
          payload,
          options: {
            // Pass the QueueJob.id so the Trigger.dev worker can call
            // back to /api/jobs/callback and update the canonical row.
            idempotencyKey: options?.idempotencyKey ?? runId,
            delay: options?.delaySeconds ? `${options.delaySeconds}s` : undefined,
            tags: options?.tags,
            metadata: { buildlishRunId: runId, taskId },
          },
        }),
      })
      if (!res.ok) {
        const errText = await res.text().catch(() => '')
        await (QueueJob as any).update(runId, {
          status: 'failed',
          error: `Trigger.dev rejected: ${res.status} ${errText}`,
        })
        throw new Error(`[jobs] trigger ${taskId} failed: ${res.status} ${errText}`)
      }
      await (QueueJob as any).update(runId, { status: 'processing' })
      return { runId }
    } catch (err) {
      // Network / config failure — mark the row failed so the operator
      // can retry from the QueueJob UI.
      await (QueueJob as any).update(runId, {
        status: 'failed',
        error: (err as Error).message,
      })
      throw err
    }
  }

  /**
   * Trigger.dev posts here on success/failure. Path is mounted by the
   * /api/jobs/callback route — this method does the persistence.
   */
  static async _completeRun(
    runId: string,
    outcome: { status: 'completed' | 'failed'; result?: unknown; error?: string; durationMs?: number },
  ): Promise<void> {
    await (QueueJob as any).update(runId, {
      status: outcome.status,
      result: outcome.result ?? null,
      error: outcome.error ?? null,
      duration: outcome.durationMs ?? null,
      completedAt: new Date().toISOString(),
    })
  }

  /** All registered task definitions — useful for the admin UI. */
  static list(): { id: string; description?: string; module?: string; queue?: string }[] {
    return Array.from(this.tasks.values()).map((t) => ({
      id: t.id,
      description: t.description,
      module: t.module,
      queue: t.queue,
    }))
  }

  /** Read recent QueueJob rows for one task id. */
  static async listRuns(taskId: string, limit = 20): Promise<unknown[]> {
    return (await (QueueJob as any).findAll({
      where: { name: taskId },
      orderBy: [{ column: 'created_at', direction: 'DESC' }],
      limit,
    })) as unknown[]
  }

  /** Reachable + authenticated? */
  static async healthcheck(): Promise<{ mode: Mode; ok: boolean; detail?: string }> {
    if (this.mode === 'inline') return { mode: 'inline', ok: true, detail: 'no remote configured' }
    try {
      const res = await fetch(`${this.config.url}/api/v1/health`, {
        headers: { Authorization: `Bearer ${this.config.apiKey}` },
      })
      return { mode: 'trigger', ok: res.ok, detail: res.ok ? undefined : `${res.status}` }
    } catch (err) {
      return { mode: 'trigger', ok: false, detail: (err as Error).message }
    }
  }

  /** Force inline mode (tests). */
  static _setMode(mode: Mode): void {
    this.mode = mode
    this.modeLogged = false
  }

  private static async runInline<TPayload, TResult>(
    task: TaskOptions<TPayload, TResult>,
    payload: TPayload,
    opts: { skipPersist?: boolean; runId?: string } = {},
  ): Promise<{ result: TResult; durationMs: number }> {
    const runId = opts.runId || cryptoRandomId()
    const ctx: RunContext = {
      runId,
      attempt: 1,
      logger: {
        info: (msg: string, meta?: unknown) => logger.info(`[jobs:${task.id}] ${msg}`, meta as Error),
        warn: (msg: string, meta?: unknown) => logger.warn(`[jobs:${task.id}] ${msg}`, meta as Error),
        error: (msg: string, meta?: unknown) => logger.error(`[jobs:${task.id}] ${msg}`, meta as Error),
      },
    }
    const started = Date.now()
    const result = await task.run(payload, ctx)
    return { result, durationMs: Date.now() - started }
  }

  private static async runInlineAndPersist<TPayload, TResult>(
    task: TaskOptions<TPayload, TResult>,
    payload: TPayload,
    runId: string,
  ): Promise<void> {
    try {
      await (QueueJob as any).update(runId, { status: 'processing', startedAt: new Date().toISOString() })
      const { result, durationMs } = await this.runInline(task, payload, { runId })
      await this._completeRun(runId, { status: 'completed', result, durationMs })
    } catch (err) {
      await this._completeRun(runId, {
        status: 'failed',
        error: (err as Error).message,
      })
    }
  }

  private static async postScheduleHint(opts: ScheduleOptions): Promise<void> {
    const res = await fetch(`${this.config.url}/api/v1/schedules`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.config.apiKey}`,
        'X-Trigger-Env': this.config.env,
      },
      body: JSON.stringify({
        id: opts.id,
        cron: opts.cron,
        taskIdentifier: opts.task.id,
        payload: opts.payload,
        timezone: opts.timezone,
      }),
    })
    if (!res.ok && res.status !== 409) {
      throw new Error(`status ${res.status}`)
    }
  }

  private static logModeOnce(): void {
    if (this.modeLogged) return
    this.modeLogged = true
    if (this.mode === 'inline') {
      logger.info('[jobs] running in INLINE mode (JOBS_TRIGGER_URL not set). QueueJob rows are still written.')
    } else {
      logger.info(`[jobs] running in REMOTE mode → ${this.config.url} (env=${this.config.env})`)
    }
  }
}

function cryptoRandomId(): string {
  const bytes = new Uint8Array(12)
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += (bytes[i] as number).toString(16).padStart(2, '0')
  return s
}
