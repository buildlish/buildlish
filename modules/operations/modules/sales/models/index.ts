import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { SalesOrder } from './SalesOrder.model'
export { SalesOrderLine } from './SalesOrderLine.model'
export { SalesTouchpoint } from './SalesTouchpoint.model'
export { SalesTeam } from './SalesTeam.model'

import { SalesOrder } from './SalesOrder.model'
import { SalesOrderLine } from './SalesOrderLine.model'
import { SalesTouchpoint } from './SalesTouchpoint.model'
import { SalesTeam } from './SalesTeam.model'

export const registerSalesModels = async (): Promise<void> => {
  const models = [SalesTeam, SalesOrder, SalesOrderLine, SalesTouchpoint]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
