export const reportDeliveryViews = [
  {
    id: 'reportdelivery.list', name: 'Report Deliveries', model: 'ReportDelivery', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'reportdelivery.list', name: 'Report Deliveries', type: 'list', model: 'ReportDelivery',
      fields: {
        reportScheduleId: { type: 'many2one', string: 'Schedule', relation: 'report_schedules' },
        reportTemplateId: { type: 'many2one', string: 'Template', relation: 'report_templates' },
        format: { type: 'string', string: 'Format' },
        fileName: { type: 'string', string: 'File' },
        deliveryMethod: { type: 'string', string: 'Method' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        duration: { type: 'integer', string: 'Duration (ms)' },
        createdAt: { type: 'timestamptz', string: 'Generated At' },
      },
      search: true, create: false, edit: false, delete: true, export: true,
      filters: [
        { id: 'all', name: 'All', domain: [], default: true },
        { id: 'success', name: 'Success', domain: [['status', '=', 'success']] },
        { id: 'failed', name: 'Failed', domain: [['status', '=', 'failed']] },
      ],
      orderBy: ['-createdAt'], limit: 50,
    }
  },
  {
    id: 'reportdelivery.form', name: 'Report Delivery', model: 'ReportDelivery', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'reportdelivery.form', name: 'Report Delivery', type: 'form', model: 'ReportDelivery', edit: false,
      fields: {
        reportScheduleId: { type: 'many2one', string: 'Schedule', relation: 'report_schedules', readonly: true },
        reportTemplateId: { type: 'many2one', string: 'Template', relation: 'report_templates', readonly: true },
        format: { type: 'string', string: 'Format', readonly: true },
        fileName: { type: 'string', string: 'File Name', readonly: true },
        fileSize: { type: 'integer', string: 'File Size (bytes)', readonly: true },
        deliveryMethod: { type: 'string', string: 'Method', readonly: true },
        recipients: { type: 'json', string: 'Recipients', readonly: true },
        status: { type: 'enum', string: 'Status', widget: 'badge', readonly: true },
        error: { type: 'text', string: 'Error', readonly: true },
        duration: { type: 'integer', string: 'Duration (ms)', readonly: true },
        createdAt: { type: 'timestamptz', string: 'Generated At', readonly: true },
      },
      layout: {
        header: [
          { columns: 3, fields: ['status', 'format', 'duration'] }
        ],
        tabs: [
          {
            name: 'Details',
            groups: [
              { string: 'Report', columns: 2, fields: ['reportScheduleId', 'reportTemplateId'] },
              { string: 'File', columns: 2, fields: ['fileName', 'fileSize'] },
              { string: 'Delivery', columns: 2, fields: ['deliveryMethod', 'recipients'] },
              { string: 'Error', columns: 1, fields: ['error'] },
            ]
          },
        ],
      },
    }
  },
]
