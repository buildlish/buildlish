import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { DocumentCategory } from './DocumentCategory.model'
export { DocumentTemplate } from './DocumentTemplate.model'
export { HrDocument } from './HrDocument.model'
export { DocumentRequest } from './DocumentRequest.model'
export { DocumentAcknowledgement } from './DocumentAcknowledgement.model'
export { HrLetterType } from './HrLetterType.model'
export { HrLetterTemplate } from './HrLetterTemplate.model'
export { HrLetter } from './HrLetter.model'

import { DocumentCategory } from './DocumentCategory.model'
import { DocumentTemplate } from './DocumentTemplate.model'
import { HrDocument } from './HrDocument.model'
import { DocumentRequest } from './DocumentRequest.model'
import { DocumentAcknowledgement } from './DocumentAcknowledgement.model'
import { HrLetterType } from './HrLetterType.model'
import { HrLetterTemplate } from './HrLetterTemplate.model'
import { HrLetter } from './HrLetter.model'

export const registerHrDocumentsModels = async (): Promise<void> => {
  const models = [DocumentCategory, DocumentTemplate, HrDocument, DocumentRequest, DocumentAcknowledgement, HrLetterType, HrLetterTemplate, HrLetter]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
