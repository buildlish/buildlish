import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { BankInstitution } from './BankInstitution.model'
export { BankConnection } from './BankConnection.model'
export { BankSyncRun } from './BankSyncRun.model'
export { BankFeedProvider } from './BankFeedProvider.model'
export { BankFeedTransaction } from './BankFeedTransaction.model'
export { BankFeedWebhookEvent } from './BankFeedWebhookEvent.model'

import { BankInstitution } from './BankInstitution.model'
import { BankConnection } from './BankConnection.model'
import { BankSyncRun } from './BankSyncRun.model'
import { BankFeedProvider } from './BankFeedProvider.model'
import { BankFeedTransaction } from './BankFeedTransaction.model'
import { BankFeedWebhookEvent } from './BankFeedWebhookEvent.model'

export const registerAccountingBankingModels = async (): Promise<void> => {
  const models = [BankInstitution, BankConnection, BankSyncRun,
                  BankFeedProvider, BankFeedTransaction, BankFeedWebhookEvent]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
