import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { StatisticalAccount } from './StatisticalAccount.model'
export { StatisticalEntry } from './StatisticalEntry.model'
export { StatisticalSeries } from './StatisticalSeries.model'

import { StatisticalAccount } from './StatisticalAccount.model'
import { StatisticalEntry } from './StatisticalEntry.model'
import { StatisticalSeries } from './StatisticalSeries.model'

export const registerAccountingStatsModels = async (): Promise<void> => {
  const models = [StatisticalAccount, StatisticalEntry, StatisticalSeries]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
