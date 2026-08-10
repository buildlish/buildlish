import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { RentTemplateFacet } from './RentTemplateFacet.model'
export { RentInstanceFacet } from './RentInstanceFacet.model'
export { RentPricingRule } from './RentPricingRule.model'
export { RentOrder } from './RentOrder.model'
export { RentOrderLine } from './RentOrderLine.model'
export { RentHandover } from './RentHandover.model'
export { RentDamageReport } from './RentDamageReport.model'

import { RentTemplateFacet } from './RentTemplateFacet.model'
import { RentInstanceFacet } from './RentInstanceFacet.model'
import { RentPricingRule } from './RentPricingRule.model'
import { RentOrder } from './RentOrder.model'
import { RentOrderLine } from './RentOrderLine.model'
import { RentHandover } from './RentHandover.model'
import { RentDamageReport } from './RentDamageReport.model'

export const registerRentalModels = async (): Promise<void> => {
  const models = [RentTemplateFacet, RentInstanceFacet, RentPricingRule,
                  RentOrder, RentOrderLine, RentHandover, RentDamageReport]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
