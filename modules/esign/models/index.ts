import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { EsignTemplate } from './EsignTemplate.model'
export { EsignEnvelope } from './EsignEnvelope.model'
export { EsignSigner } from './EsignSigner.model'
export { EsignField } from './EsignField.model'
export { EsignSignatureEvent } from './EsignSignatureEvent.model'
export { EsignReminder } from './EsignReminder.model'
export { EsignCertificate } from './EsignCertificate.model'

import { EsignTemplate } from './EsignTemplate.model'
import { EsignEnvelope } from './EsignEnvelope.model'
import { EsignSigner } from './EsignSigner.model'
import { EsignField } from './EsignField.model'
import { EsignSignatureEvent } from './EsignSignatureEvent.model'
import { EsignReminder } from './EsignReminder.model'
import { EsignCertificate } from './EsignCertificate.model'

export const registerEsignModels = async (): Promise<void> => {
  const models = [EsignTemplate, EsignEnvelope, EsignSigner, EsignField,
                  EsignSignatureEvent, EsignReminder, EsignCertificate]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
