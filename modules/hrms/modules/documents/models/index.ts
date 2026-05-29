import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { DocumentCategory } from './DocumentCategory.model'
export { DocumentTemplate } from './DocumentTemplate.model'
export { HrDocument } from './HrDocument.model'
export { DocumentRequest } from './DocumentRequest.model'
export { DocumentAcknowledgement } from './DocumentAcknowledgement.model'

import { DocumentCategory } from './DocumentCategory.model'
import { DocumentTemplate } from './DocumentTemplate.model'
import { HrDocument } from './HrDocument.model'
import { DocumentRequest } from './DocumentRequest.model'
import { DocumentAcknowledgement } from './DocumentAcknowledgement.model'

export const registerHrDocumentsModels = async (): Promise<void> => {
  const models = [DocumentCategory, DocumentTemplate, HrDocument, DocumentRequest, DocumentAcknowledgement]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
