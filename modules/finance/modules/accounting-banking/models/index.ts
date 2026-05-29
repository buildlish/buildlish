import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { BankInstitution } from './BankInstitution.model'
export { BankConnection } from './BankConnection.model'
export { BankSyncRun } from './BankSyncRun.model'

import { BankInstitution } from './BankInstitution.model'
import { BankConnection } from './BankConnection.model'
import { BankSyncRun } from './BankSyncRun.model'

export const registerAccountingBankingModels = async (): Promise<void> => {
  const models = [BankInstitution, BankConnection, BankSyncRun]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
