import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { DebtInstrument } from './DebtInstrument.model'
export { DebtSchedule } from './DebtSchedule.model'
export { DebtPayment } from './DebtPayment.model'
export { DebtCovenant } from './DebtCovenant.model'
export { DebtCovenantTest } from './DebtCovenantTest.model'
export { DebtModification } from './DebtModification.model'

import { DebtInstrument } from './DebtInstrument.model'
import { DebtSchedule } from './DebtSchedule.model'
import { DebtPayment } from './DebtPayment.model'
import { DebtCovenant } from './DebtCovenant.model'
import { DebtCovenantTest } from './DebtCovenantTest.model'
import { DebtModification } from './DebtModification.model'

export const registerAccountingDebtModels = async (): Promise<void> => {
  const models = [DebtInstrument, DebtModification, DebtSchedule, DebtPayment, DebtCovenant, DebtCovenantTest]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
