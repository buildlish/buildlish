import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { CommissionPlan } from './CommissionPlan.model'
export { CommissionTier } from './CommissionTier.model'
export { CommissionAssignment } from './CommissionAssignment.model'
export { CommissionAccrual } from './CommissionAccrual.model'
export { CommissionSplit } from './CommissionSplit.model'
export { CommissionPayout } from './CommissionPayout.model'

import { CommissionPlan } from './CommissionPlan.model'
import { CommissionTier } from './CommissionTier.model'
import { CommissionAssignment } from './CommissionAssignment.model'
import { CommissionAccrual } from './CommissionAccrual.model'
import { CommissionSplit } from './CommissionSplit.model'
import { CommissionPayout } from './CommissionPayout.model'

export const registerSalesCommissionModels = async (): Promise<void> => {
  const models = [CommissionPlan, CommissionTier, CommissionAssignment, CommissionAccrual, CommissionSplit, CommissionPayout]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
