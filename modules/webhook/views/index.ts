export { subscriptionViews } from './subscription.views'
export { deliveryViews } from './delivery.views'

import { subscriptionViews } from './subscription.views'
import { deliveryViews } from './delivery.views'

export const allWebhookViews = [
  ...subscriptionViews,
  ...deliveryViews,
]

export { allWebhookViews as allViews }
