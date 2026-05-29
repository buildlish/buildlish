import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { VendorBankRelationship } from './VendorBankRelationship.model'
export { PaymentRun } from './PaymentRun.model'
export { PaymentInstruction } from './PaymentInstruction.model'
export { BankFileExport } from './BankFileExport.model'

import { VendorBankRelationship } from './VendorBankRelationship.model'
import { PaymentRun } from './PaymentRun.model'
import { PaymentInstruction } from './PaymentInstruction.model'
import { BankFileExport } from './BankFileExport.model'

export const registerAccountingBillPayModels = async (): Promise<void> => {
  const models = [VendorBankRelationship, PaymentRun, PaymentInstruction, BankFileExport]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
