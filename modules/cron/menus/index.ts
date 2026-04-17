import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Jobs',
    code: 'cron_jobs_group',
    icon: 'timer',
    sequence: 10,
    metadata: { defaultOpen: true },
    children: [
      { name: 'Scheduled Jobs', code: 'cron_jobs', model: 'CronJob', view_id: 'cronjob.list', view_type: 'list', icon: 'clock', sequence: 1 },
      { name: 'Execution Logs', code: 'cron_logs', model: 'CronJobLog', view_id: 'cronjoblog.list', view_type: 'list', icon: 'file-text', sequence: 2 },
    ],
  },
]
