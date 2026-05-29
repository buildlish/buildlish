import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { RecurringPlan } from './RecurringPlan.model'
export { RecurringPlanItem } from './RecurringPlanItem.model'
export { Subscription } from './Subscription.model'
export { SubscriptionItem } from './SubscriptionItem.model'
export { UsageEvent } from './UsageEvent.model'
export { BillingRun } from './BillingRun.model'

import { RecurringPlan } from './RecurringPlan.model'
import { RecurringPlanItem } from './RecurringPlanItem.model'
import { Subscription } from './Subscription.model'
import { SubscriptionItem } from './SubscriptionItem.model'
import { UsageEvent } from './UsageEvent.model'
import { BillingRun } from './BillingRun.model'

export const registerAccountingRecurringModels = async (): Promise<void> => {
  const models = [RecurringPlan, RecurringPlanItem, Subscription, SubscriptionItem, BillingRun, UsageEvent]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
