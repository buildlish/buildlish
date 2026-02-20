export { teamViews } from './team.views'
export { quotationViews } from './quotation.views'
export { orderViews } from './order.views'

import { teamViews } from './team.views'
import { quotationViews } from './quotation.views'
import { orderViews } from './order.views'

export const allSalesViews = [
  ...teamViews,
  ...quotationViews,
  ...orderViews,
]

export { allSalesViews as allViews }
