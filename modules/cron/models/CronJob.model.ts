import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'cron_jobs',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false
})
export class CronJob extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Job identity
    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },

    // Schedule (cron expression: "*/5 * * * *" = every 5 minutes)
    schedule: { type: 'string', required: true, length: 100 },

    // What to execute
    jobType: {
      type: 'enum',
      enumName: 'cron_job_type_enum',
      enum: ['server_action', 'api_call', 'webhook'],
      default: 'server_action',
      required: true
    },

    // For server_action: model + action method
    targetModel: { type: 'string', length: 100 },
    targetAction: { type: 'string', length: 100 },

    // For api_call / webhook: HTTP details
    targetUrl: { type: 'url' },
    httpMethod: {
      type: 'enum',
      enumName: 'cron_http_method_enum',
      enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      default: 'POST'
    },
    headers: { type: 'json' },

    // Payload / parameters
    params: { type: 'json' },

    // Control
    enabled: { type: 'boolean', default: true },
    priority: { type: 'integer', default: 10 },
    timeout: { type: 'integer', default: 30000 },  // ms
    maxRetries: { type: 'integer', default: 3 },

    // Tracking
    lastRunAt: { type: 'datetime' },
    nextRunAt: { type: 'datetime' },
    lastStatus: {
      type: 'enum',
      enumName: 'cron_last_status_enum',
      enum: ['success', 'failed', 'running', 'never_run'],
      default: 'never_run'
    },
    lastError: { type: 'text' },
    runCount: { type: 'integer', default: 0 },
    failCount: { type: 'integer', default: 0 },
  }

  static actions = {
    run_now: {
      label: 'Run Now',
      method: 'run_now',
      confirm: 'Execute this job immediately?',
      multi: false,
    },
    toggle_enabled: {
      label: 'Toggle Enabled',
      method: 'toggle_enabled',
      multi: true,
    },
  }

  /** Manually trigger a job immediately */
  static async run_now(ids: string[]): Promise<{ message: string }> {
    const job = await CronJob.findById(ids[0])
    if (!job) throw new Error('Job not found')

    // We'll import CronRunner dynamically to avoid circular deps
    const { CronRunner } = await import('../src/CronRunner')
    await CronRunner.executeJob(job)

    return { message: `Job "${job.name}" executed` }
  }

  /** Toggle enabled/disabled state */
  static async toggle_enabled(ids: string[]): Promise<{ message: string }> {
    let toggled = 0
    for (const id of ids) {
      const job = await CronJob.findById(id)
      if (job) {
        await CronJob.update(id, { enabled: !job.enabled })
        toggled++
      }
    }
    return { message: `Toggled ${toggled} job(s)` }
  }
}
