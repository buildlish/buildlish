import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { FsmWorkOrder } from './FsmWorkOrder.model'
export { FsmWorkOrderLine } from './FsmWorkOrderLine.model'
export { FsmTechnician } from './FsmTechnician.model'
export { FsmServiceVisit } from './FsmServiceVisit.model'
export { FsmDispatchRun } from './FsmDispatchRun.model'
export { FsmPartsConsumption } from './FsmPartsConsumption.model'
export { FsmSkill } from './FsmSkill.model'
export { FsmServiceContract } from './FsmServiceContract.model'

import { FsmWorkOrder } from './FsmWorkOrder.model'
import { FsmWorkOrderLine } from './FsmWorkOrderLine.model'
import { FsmTechnician } from './FsmTechnician.model'
import { FsmServiceVisit } from './FsmServiceVisit.model'
import { FsmDispatchRun } from './FsmDispatchRun.model'
import { FsmPartsConsumption } from './FsmPartsConsumption.model'
import { FsmSkill } from './FsmSkill.model'
import { FsmServiceContract } from './FsmServiceContract.model'

export const registerFsmModels = async (): Promise<void> => {
  const models = [FsmSkill, FsmTechnician, FsmServiceContract, FsmWorkOrder,
                  FsmWorkOrderLine, FsmServiceVisit, FsmDispatchRun, FsmPartsConsumption]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
