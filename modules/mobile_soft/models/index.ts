import { ModelRegistry, ViewValidator } from '@buildlish/core'

/**
 * Mobile Soft ships ONLY the models unique to IMEI-tracked phone retail.
 * Master data is inherited from the platform, never duplicated:
 *   • Chart of Accounts → acc_accounts   (module `accounting`)
 *   • Customers/Suppliers → contacts      (module `contacts`)
 *   • Products / catalog → products       (module `products`)
 *   • Branches → branches                 (module `base`)
 * The models below reference those tables by FK.
 */
export { MsImeiUnit } from './ImeiUnit.model'
export { MsInvoice } from './Invoice.model'
export { MsInvoiceLine } from './InvoiceLine.model'
export { MsVoucher } from './Voucher.model'
export { MsTrip } from './Trip.model'

import { MsImeiUnit } from './ImeiUnit.model'
import { MsInvoice } from './Invoice.model'
import { MsInvoiceLine } from './InvoiceLine.model'
import { MsVoucher } from './Voucher.model'
import { MsTrip } from './Trip.model'

export const registerMobileSoftModels = async (): Promise<void> => {
  const models = [
    MsInvoice,
    MsImeiUnit,
    MsInvoiceLine,
    MsVoucher,
    MsTrip,
  ]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
