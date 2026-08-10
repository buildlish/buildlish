import { ModelRegistry } from '@buildlish/core'
import { SubscriptionPlan } from './SubscriptionPlan.model'
import { Subscription } from './Subscription.model'
import { SubscriptionCycle } from './SubscriptionCycle.model'

export { SubscriptionPlan, Subscription, SubscriptionCycle }

export async function registerSubscriptionModels(): Promise<void> {
  ModelRegistry.register('commerce_subscription_plans',  SubscriptionPlan)
  ModelRegistry.register('commerce_subscriptions',       Subscription)
  ModelRegistry.register('commerce_subscription_cycles', SubscriptionCycle)
}
