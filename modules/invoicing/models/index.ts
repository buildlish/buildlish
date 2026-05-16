import { ModelRegistry } from '@buildlish/core'

export { Invoice } from './Invoice.model'
export { InvoiceLine } from './InvoiceLine.model'
export { Payment } from './Payment.model'

import { Invoice } from './Invoice.model'
import { InvoiceLine } from './InvoiceLine.model'
import { Payment } from './Payment.model'

export const registerInvoicingModels = async (): Promise<void> => {
  ModelRegistry.register(Invoice.getTableName(), Invoice)
  ModelRegistry.register(InvoiceLine.getTableName(), InvoiceLine)
  ModelRegistry.register(Payment.getTableName(), Payment)
}
