import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { TaxReturnTemplate } from './TaxReturnTemplate.model'
export { TaxReturn } from './TaxReturn.model'
export { TaxReturnLine } from './TaxReturnLine.model'
export { TaxReturnSubmission } from './TaxReturnSubmission.model'
export { TaxReturnAdjustment } from './TaxReturnAdjustment.model'

import { TaxReturnTemplate } from './TaxReturnTemplate.model'
import { TaxReturn } from './TaxReturn.model'
import { TaxReturnLine } from './TaxReturnLine.model'
import { TaxReturnSubmission } from './TaxReturnSubmission.model'
import { TaxReturnAdjustment } from './TaxReturnAdjustment.model'

export const registerAccountingTaxReturnsModels = async (): Promise<void> => {
  const models = [TaxReturnTemplate, TaxReturn, TaxReturnLine, TaxReturnAdjustment, TaxReturnSubmission]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
