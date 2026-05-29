import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { AccountingBook } from './AccountingBook.model'
export { BookPolicy } from './BookPolicy.model'
export { BookMapping } from './BookMapping.model'
export { DualPosting } from './DualPosting.model'
export { BookCloseRun } from './BookCloseRun.model'

import { AccountingBook } from './AccountingBook.model'
import { BookPolicy } from './BookPolicy.model'
import { BookMapping } from './BookMapping.model'
import { DualPosting } from './DualPosting.model'
import { BookCloseRun } from './BookCloseRun.model'

export const registerAccountingMultiBookModels = async (): Promise<void> => {
  const models = [AccountingBook, BookPolicy, BookMapping, DualPosting, BookCloseRun]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
