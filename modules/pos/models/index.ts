import { ModelRegistry } from '@buildlish/core'
import { POSConfig } from './POSConfig.model'
import { POSSession } from './POSSession.model'
import { POSOrder } from './POSOrder.model'
import { POSOrderLine } from './POSOrderLine.model'
import { POSPaymentMethod } from './POSPaymentMethod.model'
import { POSPayment } from './POSPayment.model'
import { POSCategory } from './POSCategory.model'
import { POSCategoryProduct } from './POSCategoryProduct.model'
import { POSCashMovement } from './POSCashMovement.model'
import { POSReceipt } from './POSReceipt.model'

export {
  POSConfig,
  POSSession,
  POSOrder,
  POSOrderLine,
  POSPaymentMethod,
  POSPayment,
  POSCategory,
  POSCategoryProduct,
  POSCashMovement,
  POSReceipt,
}

/**
 * Register POS models. Order matters for FK reference resolution:
 *   • Methods + categories + config land first (no FK out)
 *   • Sessions reference config
 *   • Orders reference sessions + config
 *   • Lines + payments reference orders
 */
export async function registerPosModels(): Promise<void> {
  ModelRegistry.register('pos_payment_methods',   POSPaymentMethod)
  ModelRegistry.register('pos_categories',        POSCategory)
  ModelRegistry.register('pos_configs',           POSConfig)
  ModelRegistry.register('pos_sessions',          POSSession)
  ModelRegistry.register('pos_orders',            POSOrder)
  ModelRegistry.register('pos_order_lines',       POSOrderLine)
  ModelRegistry.register('pos_payments',          POSPayment)
  ModelRegistry.register('pos_category_products', POSCategoryProduct)
  ModelRegistry.register('pos_cash_movements',    POSCashMovement)
  ModelRegistry.register('pos_receipts',          POSReceipt)
}
