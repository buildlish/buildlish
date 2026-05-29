import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { Lease } from './Lease.model'
export { LeaseSchedule } from './LeaseSchedule.model'
export { LeasePayment } from './LeasePayment.model'
export { LeaseModification } from './LeaseModification.model'

import { Lease } from './Lease.model'
import { LeaseSchedule } from './LeaseSchedule.model'
import { LeasePayment } from './LeasePayment.model'
import { LeaseModification } from './LeaseModification.model'

export const registerAccountingLeaseModels = async (): Promise<void> => {
  const models = [Lease, LeaseModification, LeaseSchedule, LeasePayment]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
