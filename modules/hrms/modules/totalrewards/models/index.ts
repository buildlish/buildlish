import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { TotalRewardsStatement } from './TotalRewardsStatement.model'
export { PayEquityCheck } from './PayEquityCheck.model'
export { MarketBenchmark } from './MarketBenchmark.model'

import { TotalRewardsStatement } from './TotalRewardsStatement.model'
import { PayEquityCheck } from './PayEquityCheck.model'
import { MarketBenchmark } from './MarketBenchmark.model'

export const registerTotalRewardsModels = async (): Promise<void> => {
  const models = [TotalRewardsStatement, PayEquityCheck, MarketBenchmark]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
