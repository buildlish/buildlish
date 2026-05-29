import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { LoanProduct } from './LoanProduct.model'
export { LoanApplication } from './LoanApplication.model'
export { LoanAgreement } from './LoanAgreement.model'
export { LoanSchedule } from './LoanSchedule.model'
export { LoanRepayment } from './LoanRepayment.model'
export { SalaryAdvance } from './SalaryAdvance.model'

import { LoanProduct } from './LoanProduct.model'
import { LoanApplication } from './LoanApplication.model'
import { LoanAgreement } from './LoanAgreement.model'
import { LoanSchedule } from './LoanSchedule.model'
import { LoanRepayment } from './LoanRepayment.model'
import { SalaryAdvance } from './SalaryAdvance.model'

export const registerLoansModels = async (): Promise<void> => {
  const models = [LoanProduct, LoanApplication, LoanAgreement, LoanSchedule, LoanRepayment, SalaryAdvance]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
