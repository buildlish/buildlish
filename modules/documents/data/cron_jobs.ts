/**
 * Default cron schedules for the documents module.
 *
 * Each row hits POST /api/v1/<targetModel>/action/<targetAction>; the
 * action methods are attached to the model classes by
 * `registerDocumentJobs()` at module init.
 *
 * Schedules are conservative — tighten via UI on a per-tenant basis if
 * a workload demands more frequent sweeps.
 */
export default {
  model: 'cron_jobs',
  noupdate: true,
  records: [
    {
      xmlid: 'documents.cron_sweep_expiry',
      name: 'Documents — sweep expiring & expired',
      code: 'documents_sweep_expiry',
      description: 'Warns on documents approaching expiry, marks past-date docs as expired.',
      schedule: '0 6 * * *',                        // daily at 06:00
      jobType: 'server_action',
      targetModel: 'doc_documents',
      targetAction: 'sweepExpiringDocuments',
      params: { warnDaysAhead: 30, batchSize: 500 },
      enabled: true,
      priority: 20,
      timeout: 120000,
      maxRetries: 1,
    },
    {
      xmlid: 'documents.cron_purge_versions',
      name: 'Documents — retention purge',
      code: 'documents_purge_versions',
      description: 'Deletes DocumentVersion rows past their retention boundary (skips legal hold).',
      schedule: '0 3 * * 0',                        // weekly Sunday 03:00
      jobType: 'server_action',
      targetModel: 'doc_document_versions',
      targetAction: 'purgeRetainedVersions',
      params: { batchSize: 200, dryRun: false },
      enabled: true,
      priority: 30,
      timeout: 300000,
      maxRetries: 1,
    },
    {
      xmlid: 'documents.cron_request_reminders',
      name: 'Documents — DocumentRequest reminders',
      code: 'documents_request_reminders',
      description: 'Sends reminders for in-flight DocumentRequests per their reminder policy.',
      schedule: '0 9 * * *',                        // daily at 09:00
      jobType: 'server_action',
      targetModel: 'doc_requests',
      targetAction: 'sendRequestReminders',
      params: { batchSize: 500 },
      enabled: true,
      priority: 25,
      timeout: 180000,
      maxRetries: 1,
    },
    {
      xmlid: 'documents.cron_expire_stale_requests',
      name: 'Documents — expire stale requests',
      code: 'documents_expire_stale_requests',
      description: 'Marks DocumentRequests past their expiresAt as expired.',
      schedule: '0 * * * *',                        // hourly
      jobType: 'server_action',
      targetModel: 'doc_requests',
      targetAction: 'expireStaleRequests',
      params: { batchSize: 500 },
      enabled: true,
      priority: 15,
      timeout: 60000,
      maxRetries: 1,
    },
  ],
}
