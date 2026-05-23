export const subscriptionViews = [
  {
    id: 'webhook_subscription.list',
    name: 'Webhook Subscriptions',
    model: 'WebhookSubscription',
    type: 'list',
    module: 'webhook',
    is_default: true,
    definition: {
      id: 'webhook_subscription.list',
      name: 'Webhook Subscriptions',
      type: 'list',
      model: 'WebhookSubscription',
      search: true,
      create: true,
      edit: true,
      delete: true,
      orderBy: ['-createdAt'],
      fields: {
        name: { type: 'string', string: 'Name' },
        url: { type: 'string', string: 'Endpoint' },
        events: { type: 'json', string: 'Events' },
        active: { type: 'boolean', string: 'Active' },
        lastStatus: { type: 'string', string: 'Last Status', widget: 'badge' },
        lastDeliveredAt: { type: 'datetime', string: 'Last Delivery' },
        successCount: { type: 'integer', string: 'Successes' },
        failureCount: { type: 'integer', string: 'Failures' },
      },
      filters: [
        { id: 'active', name: 'Active', domain: [['active', '=', true]], default: true },
        { id: 'inactive', name: 'Inactive', domain: [['active', '=', false]] },
        { id: 'failing', name: 'Failing', domain: [['lastStatus', '=', 'dead_letter']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      actions: ['activate', 'deactivate', 'rotateSecret', 'testFire'],
      limit: 50,
    },
  },
  {
    id: 'webhook_subscription.form',
    name: 'Webhook Subscription',
    model: 'WebhookSubscription',
    type: 'form',
    module: 'webhook',
    is_default: true,
    definition: {
      id: 'webhook_subscription.form',
      name: 'Webhook Subscription',
      type: 'form',
      model: 'WebhookSubscription',
      edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        description: { type: 'text', string: 'Description' },
        url: { type: 'string', string: 'Endpoint URL', required: true },
        events: { type: 'json', string: 'Events (["invoice:paid", "order:created"] or ["*"])', required: true },
        secret: { type: 'password', string: 'Signing Secret', required: true },
        headers: { type: 'json', string: 'Custom Headers' },
        active: { type: 'boolean', string: 'Active' },
        maxAttempts: { type: 'integer', string: 'Max Attempts' },
        timeoutMs: { type: 'integer', string: 'Timeout (ms)' },
        lastDeliveredAt: { type: 'datetime', string: 'Last Delivery', readonly: true },
        lastStatus: { type: 'string', string: 'Last Status', readonly: true },
        successCount: { type: 'integer', string: 'Successes', readonly: true },
        failureCount: { type: 'integer', string: 'Failures', readonly: true },
      },
      actions: ['activate', 'deactivate', 'rotateSecret', 'testFire'],
      layout: {
        header: [
          { columns: 2, fields: ['name', 'active', 'url'] },
        ],
        tabs: [
          {
            name: 'Subscription',
            groups: [
              { string: 'Events', columns: 1, fields: ['events'] },
              { string: 'Description', columns: 1, fields: ['description'] },
            ],
          },
          {
            name: 'Security',
            groups: [
              { string: 'Signing', columns: 1, fields: ['secret'] },
              { string: 'Custom Headers', columns: 1, fields: ['headers'] },
            ],
          },
          {
            name: 'Delivery Policy',
            groups: [
              { columns: 2, fields: ['maxAttempts', 'timeoutMs'] },
            ],
          },
          {
            name: 'Health',
            groups: [
              { columns: 2, fields: ['lastDeliveredAt', 'lastStatus', 'successCount', 'failureCount'] },
            ],
          },
        ],
      },
    },
  },
]
