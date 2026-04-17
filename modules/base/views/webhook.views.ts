export const webhookViews = [
  {
    id: 'webhook.list', name: 'Webhooks', model: 'Webhook', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'webhook.list', name: 'Webhooks', type: 'list', model: 'Webhook',
      fields: {
        name: { type: 'string', string: 'Name' },
        url: { type: 'url', string: 'URL' },
        events: { type: 'json', string: 'Events' },
        isActive: { type: 'boolean', string: 'Active' },
        lastTriggeredAt: { type: 'timestamptz', string: 'Last Triggered' },
        lastStatus: { type: 'integer', string: 'Last Status' },
        successCount: { type: 'integer', string: 'Success' },
        failCount: { type: 'integer', string: 'Failures' },
      },
      search: true, create: true, edit: true, delete: true, export: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['isActive', '=', true]], default: true },
        { id: 'inactive', name: 'Inactive', domain: [['isActive', '=', false]] },
        { id: 'all', name: 'All Webhooks', domain: [] },
      ],
      orderBy: ['-createdAt'], limit: 20,
    }
  },
  {
    id: 'webhook.form', name: 'Webhook', model: 'Webhook', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'webhook.form', name: 'Webhook', type: 'form', model: 'Webhook', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        url: { type: 'url', string: 'Endpoint URL', required: true },
        events: { type: 'json', string: 'Event Patterns', required: true },
        secret: { type: 'string', string: 'Signing Secret' },
        headers: { type: 'json', string: 'Custom Headers', widget: 'json' },
        isActive: { type: 'boolean', string: 'Active' },
        maxRetries: { type: 'integer', string: 'Max Retries' },
        retryDelay: { type: 'integer', string: 'Retry Delay (ms)' },
        timeoutMs: { type: 'integer', string: 'Timeout (ms)' },
        domain: { type: 'json', string: 'Filter Domain', widget: 'json' },
        description: { type: 'text', string: 'Description' },
        module: { type: 'string', string: 'Module' },
        lastTriggeredAt: { type: 'timestamptz', string: 'Last Triggered', readonly: true },
        lastStatus: { type: 'integer', string: 'Last Status', readonly: true },
        successCount: { type: 'integer', string: 'Successes', readonly: true },
        failCount: { type: 'integer', string: 'Failures', readonly: true },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'isActive'] }
        ],
        tabs: [
          {
            name: 'Configuration',
            groups: [
              { string: 'Endpoint', columns: 1, fields: ['url', 'events'] },
              { string: 'Security', columns: 2, fields: ['secret', 'headers'] },
              { string: 'Behavior', columns: 3, fields: ['maxRetries', 'retryDelay', 'timeoutMs'] },
            ]
          },
          {
            name: 'Filtering',
            groups: [
              { string: 'Record Filter', columns: 1, fields: ['domain'] },
              { string: 'Scope', columns: 2, fields: ['module', 'description'] },
            ]
          },
          {
            name: 'Statistics',
            groups: [
              { string: 'Delivery Stats', columns: 4, fields: ['lastTriggeredAt', 'lastStatus', 'successCount', 'failCount'] },
            ]
          },
        ],
      },
    }
  },
]
