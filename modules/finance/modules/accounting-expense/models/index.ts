import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { ExpensePolicy } from './ExpensePolicy.model'
export { ExpenseCard } from './ExpenseCard.model'
export { ExpenseCardTxn } from './ExpenseCardTxn.model'
export { ExpenseClaim } from './ExpenseClaim.model'
export { ExpenseLine } from './ExpenseLine.model'
export { ExpenseApproval } from './ExpenseApproval.model'
export { ExpenseReimbursement } from './ExpenseReimbursement.model'

import { ExpensePolicy } from './ExpensePolicy.model'
import { ExpenseCard } from './ExpenseCard.model'
import { ExpenseCardTxn } from './ExpenseCardTxn.model'
import { ExpenseClaim } from './ExpenseClaim.model'
import { ExpenseLine } from './ExpenseLine.model'
import { ExpenseApproval } from './ExpenseApproval.model'
import { ExpenseReimbursement } from './ExpenseReimbursement.model'

export const registerAccountingExpenseModels = async (): Promise<void> => {
  const models = [ExpensePolicy, ExpenseCard, ExpenseReimbursement, ExpenseClaim, ExpenseLine, ExpenseCardTxn, ExpenseApproval]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
