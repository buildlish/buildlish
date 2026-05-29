import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { PurchaseRequisition } from './PurchaseRequisition.model'
export { Rfq } from './Rfq.model'
export { RfqLine } from './RfqLine.model'
export { RfqResponse } from './RfqResponse.model'
export { PurchaseOrder } from './PurchaseOrder.model'
export { PurchaseOrderLine } from './PurchaseOrderLine.model'
export { VendorPricelist } from './VendorPricelist.model'
export { BlanketOrder } from './BlanketOrder.model'
export { GoodsReceipt } from './GoodsReceipt.model'
export { GoodsReceiptLine } from './GoodsReceiptLine.model'
export { VendorBill } from './VendorBill.model'
export { VendorBillLine } from './VendorBillLine.model'

import { PurchaseRequisition } from './PurchaseRequisition.model'
import { Rfq } from './Rfq.model'
import { RfqLine } from './RfqLine.model'
import { RfqResponse } from './RfqResponse.model'
import { PurchaseOrder } from './PurchaseOrder.model'
import { PurchaseOrderLine } from './PurchaseOrderLine.model'
import { VendorPricelist } from './VendorPricelist.model'
import { BlanketOrder } from './BlanketOrder.model'
import { GoodsReceipt } from './GoodsReceipt.model'
import { GoodsReceiptLine } from './GoodsReceiptLine.model'
import { VendorBill } from './VendorBill.model'
import { VendorBillLine } from './VendorBillLine.model'

export const registerPurchaseModels = async (): Promise<void> => {
  // Order matters for FK creation: parents first.
  const models = [
    PurchaseRequisition,
    Rfq,
    RfqLine,
    RfqResponse,
    BlanketOrder,
    PurchaseOrder,
    PurchaseOrderLine,
    VendorPricelist,
    GoodsReceipt,
    GoodsReceiptLine,
    VendorBill,
    VendorBillLine,
  ]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
