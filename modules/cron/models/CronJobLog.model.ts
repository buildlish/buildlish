import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'cron_job_logs',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: false
})
export class CronJobLog extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Reference to job
    cronJobId: { type: 'uuid', required: true, reference: { table: 'cron_jobs', field: 'id', onDelete: 'CASCADE' } },

    // Execution details
    startedAt: { type: 'datetime', required: true },
    completedAt: { type: 'datetime' },
    duration: { type: 'integer' },  // milliseconds

    status: {
      type: 'enum',
      enumName: 'cron_log_status_enum',
      enum: ['success', 'failed', 'timeout', 'running'],
      default: 'running',
      required: true
    },

    // Result
    result: { type: 'json' },
    error: { type: 'text' },

    // Context
    triggeredBy: {
      type: 'enum',
      enumName: 'cron_trigger_enum',
      enum: ['schedule', 'manual'],
      default: 'schedule'
    },
  }
}
