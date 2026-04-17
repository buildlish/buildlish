export const cronJobViews = [
  {
    id: 'cronjob.list', name: 'Scheduled Jobs', model: 'CronJob', type: 'list', module: 'cron', is_default: true,
    definition: {
      id: 'cronjob.list', name: 'Scheduled Jobs', type: 'list', model: 'CronJob',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        schedule: { type: 'string', string: 'Schedule (Cron)' },
        jobType: { type: 'selection', string: 'Type', selection: [['server_action','Server Action'],['api_call','API Call'],['webhook','Webhook']] },
        enabled: { type: 'boolean', string: 'Enabled' },
        lastStatus: { type: 'selection', string: 'Last Status', selection: [['success','Success'],['failed','Failed'],['running','Running'],['never_run','Never Run']] },
        lastRunAt: { type: 'datetime', string: 'Last Run' },
        runCount: { type: 'integer', string: 'Runs' },
        failCount: { type: 'integer', string: 'Failures' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'enabled', name: 'Enabled', domain: [['enabled','=',true]], default: true },
        { id: 'disabled', name: 'Disabled', domain: [['enabled','=',false]] },
        { id: 'failed', name: 'Failed', domain: [['lastStatus','=','failed']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      actions: ['run_now', 'toggle_enabled'],
      orderBy: ['priority'], limit: 50,
    }
  },
  {
    id: 'cronjob.form', name: 'Scheduled Job', model: 'CronJob', type: 'form', module: 'cron', is_default: true,
    definition: {
      id: 'cronjob.form', name: 'Scheduled Job', type: 'form', model: 'CronJob', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        schedule: { type: 'string', string: 'Cron Expression', required: true },
        enabled: { type: 'boolean', string: 'Enabled' },
        description: { type: 'text', string: 'Description' },
        jobType: { type: 'selection', string: 'Job Type', required: true, selection: [['server_action','Server Action'],['api_call','API Call'],['webhook','Webhook']] },
        targetModel: { type: 'string', string: 'Target Model' },
        targetAction: { type: 'string', string: 'Action Method' },
        targetUrl: { type: 'url', string: 'Target URL' },
        httpMethod: { type: 'selection', string: 'HTTP Method', selection: [['GET','GET'],['POST','POST'],['PUT','PUT'],['PATCH','PATCH'],['DELETE','DELETE']] },
        headers: { type: 'json', string: 'Headers' },
        params: { type: 'json', string: 'Parameters' },
        priority: { type: 'integer', string: 'Priority' },
        timeout: { type: 'integer', string: 'Timeout (ms)' },
        maxRetries: { type: 'integer', string: 'Max Retries' },
        lastRunAt: { type: 'datetime', string: 'Last Run', readonly: true },
        nextRunAt: { type: 'datetime', string: 'Next Run', readonly: true },
        lastStatus: { type: 'selection', string: 'Last Status', readonly: true, selection: [['success','Success'],['failed','Failed'],['running','Running'],['never_run','Never Run']] },
        lastError: { type: 'text', string: 'Last Error', readonly: true },
        runCount: { type: 'integer', string: 'Total Runs', readonly: true },
        failCount: { type: 'integer', string: 'Total Failures', readonly: true },
      },
      actions: ['run_now', 'toggle_enabled'],
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'schedule', 'enabled'] }
        ],
        tabs: [
          {
            name: 'Configuration',
            groups: [
              { string: 'Job Type', columns: 2, fields: ['jobType', 'priority', 'timeout', 'maxRetries'] },
              { string: 'Server Action', columns: 2, fields: ['targetModel', 'targetAction'] },
              { string: 'HTTP / Webhook', columns: 2, fields: ['targetUrl', 'httpMethod'] },
              { string: 'Data', columns: 1, fields: ['headers', 'params'] },
            ]
          },
          {
            name: 'Execution Log',
            groups: [
              { string: 'Status', columns: 2, fields: ['lastStatus', 'lastRunAt', 'nextRunAt', 'runCount', 'failCount'] },
              { string: 'Last Error', columns: 1, fields: ['lastError'] },
            ]
          },
          {
            name: 'Description',
            groups: [
              { columns: 1, fields: ['description'] },
            ]
          },
        ],
      },
    }
  },
]
