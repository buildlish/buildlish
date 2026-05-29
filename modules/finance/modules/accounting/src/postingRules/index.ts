import { salesRules } from './sales'
import { purchaseRules } from './purchase'
import { paymentRules } from './payments'
import { inventoryRules } from './inventory'
import { invoiceRules } from './invoice'
import { commissionRules } from './commission'
import { depreciationRules } from './depreciation'
import { leaseRules } from './lease'
import { provisionRules } from './provisions'
import { revenueRules } from './revenue'
import { fxRevaluationRules } from './fx_revaluation'
import { debtRules } from './debt'
import { paymentSessionRules } from './payment_session'
import { registerPostingRule } from '../PostingEngine'
import type { PostingRule } from '../types'

export { salesRules } from './sales'
export { purchaseRules } from './purchase'
export { paymentRules } from './payments'
export { inventoryRules } from './inventory'
export { invoiceRules } from './invoice'
export { commissionRules } from './commission'
export { depreciationRules } from './depreciation'
export { leaseRules } from './lease'
export { provisionRules } from './provisions'
export { revenueRules } from './revenue'
export { fxRevaluationRules } from './fx_revaluation'
export { debtRules } from './debt'
export { paymentSessionRules } from './payment_session'

export const allBuiltinRules: PostingRule[] = [
  ...salesRules,
  ...purchaseRules,
  ...paymentRules,
  ...inventoryRules,
  ...invoiceRules,
  ...commissionRules,
  ...depreciationRules,
  ...leaseRules,
  ...provisionRules,
  ...revenueRules,
  ...fxRevaluationRules,
  ...debtRules,
  ...paymentSessionRules,
]

/** Register every built-in rule with the engine. Safe to call multiple times. */
export function registerBuiltinPostingRules(): void {
  for (const rule of allBuiltinRules) {
    registerPostingRule(rule)
  }
}
