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

    // Status
    status: {
      type: 'enum',
      enumName: 'queue_job_status_enum',
      enum: ['pending', 'processing', 'completed', 'failed', 'dead', 'cancelled'],
      default: 'pending',
      required: true
    },

    // Priority (lower = higher priority)
    priority: { type: 'integer', default: 10 },

    // Retry
    attempts: { type: 'integer', default: 0 },
    maxAttempts: { type: 'integer', default: 3 },
    retryDelay: { type: 'integer', default: 5000 },  // ms between retries

    // Scheduling
    scheduledAt: { type: 'datetime' },  // null = run immediately
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },

    // Execution
    duration: { type: 'integer' },      // ms
    workerId: { type: 'string', length: 100 },
    result: { type: 'json' },
    error: { type: 'text' },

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
    { columns: ['queue'] },
    { columns: ['jobType'] },
    { columns: ['module'] },
    { columns: ['referenceModel', 'referenceId'] },
  ]
}
