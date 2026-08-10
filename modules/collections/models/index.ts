import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { ColDunningPolicy } from './ColDunningPolicy.model'
export { ColCase } from './ColCase.model'
export { ColAction } from './ColAction.model'
export { ColPromiseToPay } from './ColPromiseToPay.model'
export { ColPaymentPlan } from './ColPaymentPlan.model'
export { ColPaymentPlanInstallment } from './ColPaymentPlanInstallment.model'
export { ColWriteOff } from './ColWriteOff.model'

import { ColDunningPolicy } from './ColDunningPolicy.model'
import { ColCase } from './ColCase.model'
import { ColAction } from './ColAction.model'
import { ColPromiseToPay } from './ColPromiseToPay.model'
import { ColPaymentPlan } from './ColPaymentPlan.model'
import { ColPaymentPlanInstallment } from './ColPaymentPlanInstallment.model'
import { ColWriteOff } from './ColWriteOff.model'

export const registerCollectionsModels = async (): Promise<void> => {
  const models = [ColDunningPolicy, ColCase, ColAction, ColPromiseToPay,
                  ColPaymentPlan, ColPaymentPlanInstallment, ColWriteOff]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
