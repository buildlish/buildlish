import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { EInvoiceCertificate } from './EInvoiceCertificate.model'
export { EInvoiceSubmission } from './EInvoiceSubmission.model'
export { EInvoiceAuditLog } from './EInvoiceAuditLog.model'

import { EInvoiceCertificate } from './EInvoiceCertificate.model'
import { EInvoiceSubmission } from './EInvoiceSubmission.model'
import { EInvoiceAuditLog } from './EInvoiceAuditLog.model'

export const registerAccountingEinvoicingModels = async (): Promise<void> => {
  const models = [EInvoiceCertificate, EInvoiceSubmission, EInvoiceAuditLog]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
