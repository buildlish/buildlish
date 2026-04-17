export default {
  // Menus
  'cron.menu.jobs': 'Jobs',
  'cron.menu.scheduled_jobs': 'Scheduled Jobs',
  'cron.menu.execution_logs': 'Execution Logs',

  // Fields - CronJob
  'cron.field.name': 'Name',
  'cron.field.code': 'Code',
  'cron.field.description': 'Description',
  'cron.field.schedule': 'Schedule (Cron)',
  'cron.field.jobType': 'Job Type',
  'cron.field.targetModel': 'Target Model',
  'cron.field.targetAction': 'Action Method',
  'cron.field.targetUrl': 'Target URL',
  'cron.field.httpMethod': 'HTTP Method',
  'cron.field.headers': 'Headers',
  'cron.field.params': 'Parameters',
  'cron.field.enabled': 'Enabled',
  'cron.field.priority': 'Priority',
  'cron.field.timeout': 'Timeout (ms)',
  'cron.field.maxRetries': 'Max Retries',
  'cron.field.lastRunAt': 'Last Run',
  'cron.field.nextRunAt': 'Next Run',
  'cron.field.lastStatus': 'Last Status',
  'cron.field.lastError': 'Last Error',
  'cron.field.runCount': 'Total Runs',
  'cron.field.failCount': 'Total Failures',

  // Fields - CronJobLog
  'cron.field.startedAt': 'Started At',
  'cron.field.completedAt': 'Completed At',
  'cron.field.duration': 'Duration (ms)',
  'cron.field.status': 'Status',
  'cron.field.triggeredBy': 'Triggered By',
  'cron.field.result': 'Result',
  'cron.field.error': 'Error',

  // Enums
  'cron.jobType.server_action': 'Server Action',
  'cron.jobType.api_call': 'API Call',
  'cron.jobType.webhook': 'Webhook',
  'cron.status.success': 'Success',
  'cron.status.failed': 'Failed',
  'cron.status.running': 'Running',
  'cron.status.never_run': 'Never Run',
  'cron.status.timeout': 'Timeout',
  'cron.trigger.schedule': 'Schedule',
  'cron.trigger.manual': 'Manual',

  // Actions
  'cron.action.run_now': 'Run Now',
  'cron.action.toggle_enabled': 'Toggle Enabled',
  'cron.action.run_now_confirm': 'Execute this job immediately?',

  // Filters
  'cron.filter.enabled': 'Enabled',
  'cron.filter.disabled': 'Disabled',
  'cron.filter.failed': 'Failed',
  'cron.filter.all': 'All',

  // Tab names
  'cron.tab.configuration': 'Configuration',
  'cron.tab.execution_log': 'Execution Log',
  'cron.tab.description': 'Description',
  'cron.tab.details': 'Details',

  // Groups
  'cron.group.job_type': 'Job Type',
  'cron.group.server_action': 'Server Action',
  'cron.group.http_webhook': 'HTTP / Webhook',
  'cron.group.data': 'Data',
  'cron.group.status': 'Status',
  'cron.group.last_error': 'Last Error',
  'cron.group.timing': 'Timing',
  'cron.group.result': 'Result',
  'cron.group.error': 'Error',
}
