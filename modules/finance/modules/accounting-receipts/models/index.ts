import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { AccReceiptInboxChannel } from './AccReceiptInboxChannel.model'
export { AccReceipt } from './AccReceipt.model'
export { AccReceiptExtractionRun } from './AccReceiptExtractionRun.model'
export { AccReceiptVendorCoding } from './AccReceiptVendorCoding.model'

import { AccReceiptInboxChannel } from './AccReceiptInboxChannel.model'
import { AccReceipt } from './AccReceipt.model'
import { AccReceiptExtractionRun } from './AccReceiptExtractionRun.model'
import { AccReceiptVendorCoding } from './AccReceiptVendorCoding.model'

export const registerAccountingReceiptsModels = async (): Promise<void> => {
  const models = [AccReceiptInboxChannel, AccReceipt, AccReceiptExtractionRun, AccReceiptVendorCoding]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
