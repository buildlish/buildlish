import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { HrCaseType } from './HrCaseType.model'
export { HrCasePolicy } from './HrCasePolicy.model'
export { HrKnowledgeArticle } from './HrKnowledgeArticle.model'
export { HrCase } from './HrCase.model'
export { HrCaseMessage } from './HrCaseMessage.model'

import { HrCaseType } from './HrCaseType.model'
import { HrCasePolicy } from './HrCasePolicy.model'
import { HrKnowledgeArticle } from './HrKnowledgeArticle.model'
import { HrCase } from './HrCase.model'
import { HrCaseMessage } from './HrCaseMessage.model'

export const registerCasesModels = async (): Promise<void> => {
  const models = [HrCaseType, HrCasePolicy, HrKnowledgeArticle, HrCase, HrCaseMessage]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
