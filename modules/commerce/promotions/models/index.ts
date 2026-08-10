import { ModelRegistry } from '@buildlish/core'
import { Promotion } from './Promotion.model'
import { PromotionRule } from './PromotionRule.model'
import { PromotionUse } from './PromotionUse.model'

export { Promotion, PromotionRule, PromotionUse }

export async function registerPromotionModels(): Promise<void> {
  ModelRegistry.register('commerce_promotions',      Promotion)
  ModelRegistry.register('commerce_promotion_rules', PromotionRule)
  ModelRegistry.register('commerce_promotion_uses',  PromotionUse)
}
