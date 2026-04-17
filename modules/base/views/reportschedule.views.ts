export const reportScheduleViews = [
  {
    id: 'reportschedule.list', name: 'Report Schedules', model: 'ReportSchedule', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'reportschedule.list', name: 'Report Schedules', type: 'list', model: 'ReportSchedule',
      fields: {
        name: { type: 'string', string: 'Name' },
        reportTemplateId: { type: 'many2one', string: 'Report Template', relation: 'report_templates' },
        model: { type: 'string', string: 'Model' },
        format: { type: 'enum', string: 'Format', widget: 'badge' },
        schedule: { type: 'string', string: 'Schedule (Cron)' },
        deliveryMethod: { type: 'enum', string: 'Delivery', widget: 'badge' },
        enabled: { type: 'boolean', string: 'Enabled' },
        lastRunAt: { type: 'timestamptz', string: 'Last Run' },
        lastStatus: { type: 'enum', string: 'Status', widget: 'badge' },
        runCount: { type: 'integer', string: 'Runs' },
      },
      search: true, create: true, edit: true, delete: true, export: true,
      filters: [
        { id: 'enabled', name: 'Enabled', domain: [['enabled', '=', true]], default: true },
        { id: 'all', name: 'All', domain: [] },
        { id: 'failed', name: 'Failed', domain: [['lastStatus', '=', 'failed']] },
      ],
      orderBy: ['-createdAt'], limit: 20,
    }
  },
  {
    id: 'reportschedule.form', name: 'Report Schedule', model: 'ReportSchedule', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'reportschedule.form', name: 'Report Schedule', type: 'form', model: 'ReportSchedule', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        reportTemplateId: { type: 'many2one', string: 'Report Template', relation: 'report_templates', required: true },
        model: { type: 'string', string: 'Model (table name)', required: true },
        format: { type: 'enum', string: 'Output Format', required: true },
        schedule: { type: 'string', string: 'Cron Expression', required: true },
        deliveryMethod: { type: 'enum', string: 'Delivery Method', required: true },
        recipients: { type: 'json', string: 'Recipients (email list)', required: true },
        emailSubject: { type: 'string', string: 'Email Subject' },
        emailBody: { type: 'text', string: 'Email Body' },
        domain: { type: 'json', string: 'Record Filter', widget: 'json' },
        params: { type: 'json', string: 'Extra Parameters', widget: 'json' },
        enabled: { type: 'boolean', string: 'Enabled' },
        startDate: { type: 'date', string: 'Start Date' },
        endDate: { type: 'date', string: 'End Date' },
        description: { type: 'text', string: 'Description' },
        lastRunAt: { type: 'timestamptz', string: 'Last Run', readonly: true },
        lastStatus: { type: 'enum', string: 'Last Status', widget: 'badge', readonly: true },
        lastError: { type: 'text', string: 'Last Error', readonly: true },
        runCount: { type: 'integer', string: 'Run Count', readonly: true },
        failCount: { type: 'integer', string: 'Fail Count', readonly: true },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'enabled'] }
        ],
        tabs: [
          {
            name: 'Report',
            groups: [
              { string: 'Report Settings', columns: 2, fields: ['reportTemplateId', 'model', 'format', 'schedule'] },
              { string: 'Record Filter', columns: 1, fields: ['domain'] },
              { string: 'Extra Parameters', columns: 1, fields: ['params'] },
            ]
          },
          {
            name: 'Delivery',
            groups: [
              { string: 'Delivery Settings', columns: 2, fields: ['deliveryMethod', 'recipients'] },
              { string: 'Email Template', columns: 1, fields: ['emailSubject', 'emailBody'] },
              { string: 'Date Range', columns: 2, fields: ['startDate', 'endDate'] },
            ]
          },
          {
            name: 'Status',
            groups: [
              { string: 'Execution History', columns: 3, fields: ['lastRunAt', 'lastStatus', 'runCount'] },
              { string: 'Errors', columns: 2, fields: ['failCount', 'lastError'] },
            ]
          },
          {
            name: 'Notes',
            groups: [
              { string: 'Description', columns: 1, fields: ['description'] },
            ]
          },
        ],
      },
    }
  },
]
