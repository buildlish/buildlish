import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { DocumentType } from './DocumentType.model'
export { DocumentFolder } from './DocumentFolder.model'
export { Document } from './Document.model'
export { DocumentVersion } from './DocumentVersion.model'
export { DocumentAttachment } from './DocumentAttachment.model'
export { DocumentFieldValue } from './DocumentFieldValue.model'
export { DocumentAccessGrant } from './DocumentAccessGrant.model'
export { DocumentRequest } from './DocumentRequest.model'
export { DocumentRequestItem } from './DocumentRequestItem.model'
export { DocumentTargetMapping } from './DocumentTargetMapping.model'
export { DocumentTargetProposal } from './DocumentTargetProposal.model'

import { DocumentType } from './DocumentType.model'
import { DocumentFolder } from './DocumentFolder.model'
import { Document } from './Document.model'
import { DocumentVersion } from './DocumentVersion.model'
import { DocumentAttachment } from './DocumentAttachment.model'
import { DocumentFieldValue } from './DocumentFieldValue.model'
import { DocumentAccessGrant } from './DocumentAccessGrant.model'
import { DocumentRequest } from './DocumentRequest.model'
import { DocumentRequestItem } from './DocumentRequestItem.model'
import { DocumentTargetMapping } from './DocumentTargetMapping.model'
import { DocumentTargetProposal } from './DocumentTargetProposal.model'

export const registerDocumentsModels = async (): Promise<void> => {
  const models = [
    DocumentType,
    DocumentFolder,
    Document,
    DocumentVersion,
    DocumentAttachment,
    DocumentFieldValue,
    DocumentAccessGrant,
    DocumentRequest,
    DocumentRequestItem,
    DocumentTargetMapping,
    DocumentTargetProposal,
  ]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
