import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { MemPlan } from './MemPlan.model'
export { MemBenefit } from './MemBenefit.model'
export { MemFamilyGroup } from './MemFamilyGroup.model'
export { MemMembership } from './MemMembership.model'
export { MemCheckIn } from './MemCheckIn.model'
export { MemPayment } from './MemPayment.model'

import { MemPlan } from './MemPlan.model'
import { MemBenefit } from './MemBenefit.model'
import { MemFamilyGroup } from './MemFamilyGroup.model'
import { MemMembership } from './MemMembership.model'
import { MemCheckIn } from './MemCheckIn.model'
import { MemPayment } from './MemPayment.model'

export const registerMembershipModels = async (): Promise<void> => {
  const models = [MemPlan, MemBenefit, MemFamilyGroup, MemMembership, MemCheckIn, MemPayment]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
