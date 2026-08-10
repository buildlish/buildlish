/**
 * Default retention policies, seeded once per install.
 *
 *   1. Global default — 90 days hot, ~9 months rollup (so any tenant
 *      gets year-long auditability with a bounded hot table)
 *   2. Chatty entities — 14 days hot, 60 days rollup. queue_jobs and
 *      log_messages can write hundreds of rows per record per hour;
 *      anything past 2 weeks is virtually never read.
 *   3. Compliance-sensitive — financial entities keep 2 years hot.
 *      Trim per-tenant if a contract requires longer.
 *
 * Edit and re-run install to update; the noupdate flag is off so the
 * file is the source of truth.
 */
export default {
  model: 'audit_retention_policies',
  noupdate: false,
  records: [
    {
      xmlid: 'audit_retention.default',
      tenantId: null,
      entityType: null,
      hotDays: 90,
      warmDays: 275,
      archive: false,
      sampleRowsPerDay: 5,
      isActive: true,
      notes: 'Platform-wide default. Override per tenant or per entity.',
    },
    {
      xmlid: 'audit_retention.chatty_queue_jobs',
      tenantId: null,
      entityType: 'queue_jobs',
      hotDays: 14,
      warmDays: 60,
      archive: false,
      sampleRowsPerDay: 2,
      isActive: true,
      notes: 'Chatty entity — short hot window, modest rollup retention.',
    },
    {
      xmlid: 'audit_retention.chatty_log_messages',
      tenantId: null,
      entityType: 'log_messages',
      hotDays: 7,
      warmDays: 30,
      archive: false,
      sampleRowsPerDay: 1,
      isActive: true,
      notes: 'log_messages — very chatty. 1-week hot, 1-month rollup.',
    },
    {
      xmlid: 'audit_retention.compliance_invoices',
      tenantId: null,
      entityType: 'acc_invoices',
      hotDays: 730,
      warmDays: 1825,
      archive: true,
      sampleRowsPerDay: 10,
      isActive: true,
      notes: 'Financial — 2-year hot, 5-year rollup, archive to object storage.',
    },
    {
      xmlid: 'audit_retention.compliance_journal_entries',
      tenantId: null,
      entityType: 'acc_journal_entries',
      hotDays: 730,
      warmDays: 1825,
      archive: true,
      sampleRowsPerDay: 10,
      isActive: true,
      notes: 'Financial — 2-year hot, 5-year rollup, archive to object storage.',
    },
  ],
}
