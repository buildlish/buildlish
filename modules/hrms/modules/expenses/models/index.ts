import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { ExpenseCategory } from './ExpenseCategory.model'
export { ExpensePolicy } from './ExpensePolicy.model'
export { ExpenseReport } from './ExpenseReport.model'
export { ExpenseLine } from './ExpenseLine.model'

import { ExpenseCategory } from './ExpenseCategory.model'
import { ExpensePolicy } from './ExpensePolicy.model'
import { ExpenseReport } from './ExpenseReport.model'
import { ExpenseLine } from './ExpenseLine.model'

export const registerExpensesModels = async (): Promise<void> => {
  const models = [ExpenseCategory, ExpensePolicy, ExpenseReport, ExpenseLine]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
