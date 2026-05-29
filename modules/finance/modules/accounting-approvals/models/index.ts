import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { ApprovalPolicy } from './ApprovalPolicy.model'
export { ApprovalRun } from './ApprovalRun.model'
export { ApprovalStep } from './ApprovalStep.model'
export { ApprovalAction } from './ApprovalAction.model'
export { ApprovalDelegation } from './ApprovalDelegation.model'

import { ApprovalPolicy } from './ApprovalPolicy.model'
import { ApprovalRun } from './ApprovalRun.model'
import { ApprovalStep } from './ApprovalStep.model'
import { ApprovalAction } from './ApprovalAction.model'
import { ApprovalDelegation } from './ApprovalDelegation.model'

export const registerAccountingApprovalsModels = async (): Promise<void> => {
  const models = [ApprovalPolicy, ApprovalDelegation, ApprovalRun, ApprovalStep, ApprovalAction]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
