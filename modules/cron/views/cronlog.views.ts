export const cronLogViews = [
  {
    id: 'cronjoblog.list', name: 'Execution Logs', model: 'CronJobLog', type: 'list', module: 'cron', is_default: true,
    definition: {
      id: 'cronjoblog.list', name: 'Execution Logs', type: 'list', model: 'CronJobLog',
      fields: {
        cronJobId: { type: 'many2one', string: 'Job', relation: 'cron_jobs' },
        startedAt: { type: 'datetime', string: 'Started' },
        completedAt: { type: 'datetime', string: 'Completed' },
        duration: { type: 'integer', string: 'Duration (ms)' },
        status: { type: 'selection', string: 'Status', selection: [['success','Success'],['failed','Failed'],['timeout','Timeout'],['running','Running']] },
        triggeredBy: { type: 'selection', string: 'Trigger', selection: [['schedule','Schedule'],['manual','Manual']] },
      },
      search: true, create: false, edit: false, delete: true,
      filters: [
        { id: 'all', name: 'All', domain: [], default: true },
        { id: 'failed', name: 'Failed', domain: [['status','=','failed']] },
        { id: 'success', name: 'Success', domain: [['status','=','success']] },
      ],
      orderBy: ['-startedAt'], limit: 50,
    }
  },
  {
    id: 'cronjoblog.form', name: 'Execution Log', model: 'CronJobLog', type: 'form', module: 'cron', is_default: true,
    definition: {
      id: 'cronjoblog.form', name: 'Execution Log', type: 'form', model: 'CronJobLog', edit: false,
      fields: {
        cronJobId: { type: 'many2one', string: 'Job', relation: 'cron_jobs' },
        startedAt: { type: 'datetime', string: 'Started' },
        completedAt: { type: 'datetime', string: 'Completed' },
        duration: { type: 'integer', string: 'Duration (ms)' },
        status: { type: 'selection', string: 'Status', selection: [['success','Success'],['failed','Failed'],['timeout','Timeout'],['running','Running']] },
        triggeredBy: { type: 'selection', string: 'Trigger', selection: [['schedule','Schedule'],['manual','Manual']] },
        result: { type: 'json', string: 'Result' },
        error: { type: 'text', string: 'Error' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['cronJobId', 'status', 'triggeredBy', 'duration'] }
        ],
        tabs: [
          {
            name: 'Details',
            groups: [
              { string: 'Timing', columns: 2, fields: ['startedAt', 'completedAt'] },
              { string: 'Result', columns: 1, fields: ['result'] },
              { string: 'Error', columns: 1, fields: ['error'] },
            ]
          },
        ],
      },
    }
  },
]
