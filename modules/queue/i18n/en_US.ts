export default {
  // Menus
  'queue.menu.queue': 'Queue',
  'queue.menu.jobs': 'Jobs',
  'queue.menu.workers': 'Workers',

  // Fields - QueueJob
  'queue.field.name': 'Job Name',
  'queue.field.queue': 'Queue',
  'queue.field.jobType': 'Type',
  'queue.field.payload': 'Payload',
  'queue.field.targetModel': 'Target Model',
  'queue.field.targetAction': 'Target Action',
  'queue.field.status': 'Status',
  'queue.field.priority': 'Priority',
  'queue.field.attempts': 'Attempts',
  'queue.field.maxAttempts': 'Max Attempts',
  'queue.field.retryDelay': 'Retry Delay (ms)',
  'queue.field.scheduledAt': 'Scheduled At',
  'queue.field.startedAt': 'Started At',
  'queue.field.completedAt': 'Completed At',
  'queue.field.duration': 'Duration (ms)',
  'queue.field.workerId': 'Worker',
  'queue.field.result': 'Result',
  'queue.field.error': 'Error',
  'queue.field.module': 'Module',
  'queue.field.referenceModel': 'Ref Model',
  'queue.field.referenceId': 'Ref ID',

  // Fields - QueueWorker
  'queue.field.worker_name': 'Worker',
  'queue.field.queues': 'Queues',
  'queue.field.processedCount': 'Processed',
  'queue.field.failedCount': 'Failed',
  'queue.field.lastHeartbeat': 'Last Heartbeat',
  'queue.field.hostname': 'Host',
  'queue.field.pid': 'PID',
  'queue.field.currentJobId': 'Current Job',

  // Enums
  'queue.jobType.server_action': 'Server Action',
  'queue.jobType.email': 'Email',
  'queue.jobType.report': 'Report',
  'queue.jobType.import': 'Import',
  'queue.jobType.export': 'Export',
  'queue.jobType.webhook': 'Webhook',
  'queue.jobType.custom': 'Custom',
  'queue.status.pending': 'Pending',
  'queue.status.processing': 'Processing',
  'queue.status.completed': 'Completed',
  'queue.status.failed': 'Failed',
  'queue.status.dead': 'Dead',
  'queue.status.cancelled': 'Cancelled',
  'queue.workerStatus.active': 'Active',
  'queue.workerStatus.idle': 'Idle',
  'queue.workerStatus.stopped': 'Stopped',
  'queue.workerStatus.dead': 'Dead',

  // Actions
  'queue.action.retry': 'Retry',
  'queue.action.cancel': 'Cancel',
  'queue.action.retry_confirm': 'Retry this failed job?',
  'queue.action.cancel_confirm': 'Cancel this pending job?',

  // Filters
  'queue.filter.pending': 'Pending',
  'queue.filter.processing': 'Processing',
  'queue.filter.failed': 'Failed',
  'queue.filter.completed': 'Completed',

  // Tabs
  'queue.tab.execution': 'Execution',
  'queue.tab.result': 'Result',
  'queue.tab.reference': 'Reference',

  // Groups
  'queue.group.target': 'Target',
  'queue.group.timing': 'Timing',
  'queue.group.retry': 'Retry',
}
