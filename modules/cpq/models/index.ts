import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { CpqConfigurator } from './CpqConfigurator.model'
export { CpqOption } from './CpqOption.model'
export { CpqOptionRule } from './CpqOptionRule.model'
export { CpqPricingTier } from './CpqPricingTier.model'
export { CpqBundleRule } from './CpqBundleRule.model'
export { CpqApprovalRule } from './CpqApprovalRule.model'
export { CpqQuoteLineFacet } from './CpqQuoteLineFacet.model'

import { CpqConfigurator } from './CpqConfigurator.model'
import { CpqOption } from './CpqOption.model'
import { CpqOptionRule } from './CpqOptionRule.model'
import { CpqPricingTier } from './CpqPricingTier.model'
import { CpqBundleRule } from './CpqBundleRule.model'
import { CpqApprovalRule } from './CpqApprovalRule.model'
import { CpqQuoteLineFacet } from './CpqQuoteLineFacet.model'

export const registerCpqModels = async (): Promise<void> => {
  const models = [CpqConfigurator, CpqOption, CpqOptionRule, CpqPricingTier,
                  CpqBundleRule, CpqApprovalRule, CpqQuoteLineFacet]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
