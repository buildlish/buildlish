/**
 * Daily retention sweep, registered as a CronJob row so the cron
 * module's runner picks it up. Targets a queue handler registered
 * by AuditRetentionModule.generateApis(), so the actual work runs
 * on the durable queue (idempotent + DLQ + observable).
 */
export default {
  model: 'cron_jobs',
  noupdate: true,
  records: [
    {
      xmlid: 'audit_retention.cron_sweep',
      name: 'Audit retention — daily sweep',
      code: 'audit_retention_sweep',
      description: 'Rolls hot audit_logs rows past their retention window into AuditRollup and deletes the originals. Runs once per day at 03:30 UTC (off-peak for most regions).',
      schedule: '30 3 * * *',
      jobType: 'server_action',
      // Hit the queue admin endpoint to enqueue the actual sweep —
      // keeps cron simple and lets the queue handle retries / DLQ.
      targetModel: 'queue_jobs',
      targetAction: 'enqueue_audit_retention_sweep',
      params: {},
      enabled: true,
      priority: 50,
      timeout: 600000,        // 10 min — sweep can be heavy on first run
      maxRetries: 1,
    },
  ],
}
