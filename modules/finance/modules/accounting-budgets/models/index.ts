import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { Budget } from './Budget.model'
export { BudgetLine } from './BudgetLine.model'
export { BudgetRevision } from './BudgetRevision.model'

import { Budget } from './Budget.model'
import { BudgetLine } from './BudgetLine.model'
import { BudgetRevision } from './BudgetRevision.model'

export const registerAccountingBudgetsModels = async (): Promise<void> => {
  const models = [Budget, BudgetLine, BudgetRevision]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
