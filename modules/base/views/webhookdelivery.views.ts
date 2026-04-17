export const webhookdeliveryViews = [
  {
    id: 'webhookdelivery.list', name: 'Webhook Deliveries', model: 'WebhookDelivery', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'webhookdelivery.list', name: 'Webhook Deliveries', type: 'list', model: 'WebhookDelivery',
      fields: {
        webhookId: { type: 'many2one', string: 'Webhook', relation: 'webhooks' },
        event: { type: 'string', string: 'Event' },
        requestUrl: { type: 'url', string: 'URL' },
        responseStatus: { type: 'integer', string: 'HTTP Status' },
        duration: { type: 'integer', string: 'Duration (ms)' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        attempt: { type: 'integer', string: 'Attempt' },
        createdAt: { type: 'timestamptz', string: 'Sent At' },
      },
      search: true, create: false, edit: false, delete: true, export: true,
      filters: [
        { id: 'all', name: 'All', domain: [], default: true },
        { id: 'success', name: 'Success', domain: [['status', '=', 'success']] },
        { id: 'failed', name: 'Failed', domain: [['status', '=', 'failed']] },
        { id: 'pending', name: 'Pending', domain: [['status', '=', 'pending']] },
      ],
      orderBy: ['-createdAt'], limit: 50,
    }
  },
  {
    id: 'webhookdelivery.form', name: 'Webhook Delivery', model: 'WebhookDelivery', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'webhookdelivery.form', name: 'Webhook Delivery', type: 'form', model: 'WebhookDelivery', edit: false,
      fields: {
        webhookId: { type: 'many2one', string: 'Webhook', relation: 'webhooks', readonly: true },
        event: { type: 'string', string: 'Event', readonly: true },
        requestUrl: { type: 'url', string: 'URL', readonly: true },
        requestHeaders: { type: 'json', string: 'Request Headers', widget: 'json', readonly: true },
        requestBody: { type: 'json', string: 'Request Body', widget: 'json', readonly: true },
        responseStatus: { type: 'integer', string: 'HTTP Status', readonly: true },
        responseHeaders: { type: 'json', string: 'Response Headers', widget: 'json', readonly: true },
        responseBody: { type: 'text', string: 'Response Body', readonly: true },
        duration: { type: 'integer', string: 'Duration (ms)', readonly: true },
        status: { type: 'enum', string: 'Status', widget: 'badge', readonly: true },
        error: { type: 'text', string: 'Error', readonly: true },
        attempt: { type: 'integer', string: 'Attempt', readonly: true },
        nextRetryAt: { type: 'timestamptz', string: 'Next Retry', readonly: true },
        createdAt: { type: 'timestamptz', string: 'Created', readonly: true },
      },
      layout: {
        header: [
          { columns: 3, fields: ['event', 'status', 'duration'] }
        ],
        tabs: [
          {
            name: 'Request',
            groups: [
              { string: 'Endpoint', columns: 2, fields: ['webhookId', 'requestUrl'] },
              { string: 'Headers', columns: 1, fields: ['requestHeaders'] },
              { string: 'Body', columns: 1, fields: ['requestBody'] },
            ]
          },
          {
            name: 'Response',
            groups: [
              { string: 'Status', columns: 3, fields: ['responseStatus', 'attempt', 'nextRetryAt'] },
              { string: 'Headers', columns: 1, fields: ['responseHeaders'] },
              { string: 'Body', columns: 1, fields: ['responseBody'] },
              { string: 'Error', columns: 1, fields: ['error'] },
            ]
          },
        ],
      },
    }
  },
]
