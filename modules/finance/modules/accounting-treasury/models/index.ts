import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { CashPosition } from './CashPosition.model'
export { LiquidityForecast } from './LiquidityForecast.model'
export { FxHedge } from './FxHedge.model'
export { FxHedgeLeg } from './FxHedgeLeg.model'
export { CashPool } from './CashPool.model'
export { CashSweepRule } from './CashSweepRule.model'
export { CounterpartyExposure } from './CounterpartyExposure.model'

import { CashPosition } from './CashPosition.model'
import { LiquidityForecast } from './LiquidityForecast.model'
import { FxHedge } from './FxHedge.model'
import { FxHedgeLeg } from './FxHedgeLeg.model'
import { CashPool } from './CashPool.model'
import { CashSweepRule } from './CashSweepRule.model'
import { CounterpartyExposure } from './CounterpartyExposure.model'

export const registerAccountingTreasuryModels = async (): Promise<void> => {
  const models = [CashPool, CashSweepRule, CashPosition, LiquidityForecast, FxHedge, FxHedgeLeg, CounterpartyExposure]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
