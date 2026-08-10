import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Webhooks',
    code: 'webhook_main',
    icon: 'webhook',
    sequence: 10,
    metadata: { defaultOpen: true },
    children: [
      {
        name: 'Subscriptions',
        code: 'webhook_subscriptions',
        model: 'WebhookSubscription',
        view_id: 'webhook_subscription.list',
        view_type: 'list',
        icon: 'rss',
        sequence: 1,
      },
      {
        name: 'Delivery Log',
        code: 'webhook_deliveries',
        model: 'WebhookEventDelivery',
        view_id: 'webhook_delivery.list',
        view_type: 'list',
        icon: 'send',
        sequence: 2,
      },
    ],
  },
]
