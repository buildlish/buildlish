import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'queue_jobs',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: false
})
export class QueueJob extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Job identity
    name: { type: 'string', required: true, length: 200 },
    queue: { type: 'string', required: true, length: 100, default: 'default' },

    // What to execute
    jobType: {
      type: 'enum',
      enumName: 'queue_job_type_enum',
      enum: ['server_action', 'email', 'report', 'import', 'export', 'webhook', 'custom'],
      required: true,
      default: 'server_action'
    },

    // Payload — all job-type-specific data goes here
    payload: { type: 'json', required: true },

    // For server_action shorthand
    targetModel: { type: 'string', length: 100 },
    targetAction: { type: 'string', length: 100 },

    // Status. `blocked` = waiting on `dependsOn` jobs; the picker
    // promotes blocked → pending when every dep reaches 'completed'.
    status: {
      type: 'enum',
      enumName: 'queue_job_status_enum',
      enum: ['pending', 'processing', 'completed', 'failed', 'dead', 'cancelled', 'blocked'],
      default: 'pending',
      required: true
    },

    // Priority (lower = higher priority)
    priority: { type: 'integer', default: 10 },

    // Retry
    attempts: { type: 'integer', default: 0 },
    maxAttempts: { type: 'integer', default: 3 },
    retryDelay: { type: 'integer', default: 5000 },        // ms — base delay
    backoffStrategy: {                                      // 'fixed' | 'linear' | 'exponential'
      type: 'enum',
      enumName: 'queue_backoff_strategy_enum',
      enum: ['fixed', 'linear', 'exponential'],
      default: 'exponential',
    },
    backoffJitter: { type: 'boolean', default: true },     // ±25% randomness to space out retry storms

    // Scheduling
    scheduledAt: { type: 'datetime' },                     // first-run wall clock (null = ASAP)
    nextAttemptAt: { type: 'datetime' },                   // retry wall clock — picker checks this AFTER scheduledAt
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },

    // Per-job execution timeout. Picker enforces via Promise.race;
    // exceeded jobs fail with 'timeout' and follow the normal retry
    // path. 0 / null = no timeout (use sparingly — a hung job blocks
    // a worker slot for the full poll interval otherwise).
    timeoutMs: { type: 'integer' },

    // Idempotency: if a row exists with the same key AND its last
    // create was within `idempotencyWindowSec`, `enqueue()` returns
    // that row instead of inserting a new one. Lets callers safely
    // retry network requests without producing duplicate side
    // effects (UI double-click producing two emails, etc.).
    idempotencyKey: { type: 'string', length: 200 },
    idempotencyWindowSec: { type: 'integer', default: 86400 }, // 24h default dedup window

    // Job DAG: this job is held in 'blocked' status until every id in
    // `dependsOn` has reached 'completed'. The picker flips blocked
    // → pending when deps clear — keeps the lock window short instead
    // of long-polling each dependency.
    dependsOn: { type: 'json' },                           // string[] of parent job ids

    // Execution
    duration: { type: 'integer' },                         // ms — last attempt's wall-clock
    workerId: { type: 'string', length: 100 },
    result: { type: 'json' },
    error: { type: 'text' },                                // last attempt's error message
    // Per-attempt log so an operator can see what changed between
    // retries. Appended to on each failure; capped at maxAttempts.
    // Cleared on completion, retained on death for triage.
    attemptHistory: { type: 'json' },                      // Array<{ attempt, at, durationMs, error?, workerId? }>

    // Grouping
    module: { type: 'string', length: 100 },  // which module submitted this
    referenceModel: { type: 'string', length: 100 },
    referenceId: { type: 'uuid' },
  }

  static actions = {
    retry_job: {
      string: 'Retry',
      confirm: 'Retry this failed job?',
      multi: true,
      states: ['failed', 'dead'],
    },
    cancel_job: {
      string: 'Cancel',
      confirm: 'Cancel this pending job?',
      multi: true,
      states: ['pending'],
    },
  }

  static async retry_job(ids: string[]): Promise<{ message: string }> {
    let retried = 0
    for (const id of ids) {
      const job = await QueueJob.findById(id) as any
      if (job && (job.status === 'failed' || job.status === 'dead')) {
        await QueueJob.update(id, {
          status: 'pending',
          attempts: 0,
          error: null,
          result: null,
          startedAt: null,
          completedAt: null,
          workerId: null,
          duration: null,
        })
        retried++
      }
    }
    return { message: `${retried} job(s) re-queued` }
  }

  static async cancel_job(ids: string[]): Promise<{ message: string }> {
    let cancelled = 0
    for (const id of ids) {
      const job = await QueueJob.findById(id) as any
      if (job && job.status === 'pending') {
        await QueueJob.update(id, { status: 'cancelled' })
        cancelled++
      }
    }
    return { message: `${cancelled} job(s) cancelled` }
  }

  static indexes = [
    { columns: ['status', 'priority', 'created_at'], name: 'idx_queue_jobs_pickup' },
    // Picker reads (status, scheduledAt, nextAttemptAt) every poll;
    // composite index so the planner can range-scan instead of seq-scan.
    { columns: ['status', 'nextAttemptAt'], name: 'idx_queue_jobs_retry' },
    // Dedup lookup — `enqueue()` queries by key + created_at window.
    { columns: ['idempotencyKey'], name: 'idx_queue_jobs_idem' },
    { columns: ['queue'] },
    { columns: ['jobType'] },
    { columns: ['module'] },
    { columns: ['referenceModel', 'referenceId'] },
  ]
}
