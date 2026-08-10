import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { BenefitCarrier } from './BenefitCarrier.model'
export { BenefitPlan } from './BenefitPlan.model'
export { BenefitEnrollmentWindow } from './BenefitEnrollmentWindow.model'
export { BenefitEnrollment } from './BenefitEnrollment.model'
export { BenefitClaim } from './BenefitClaim.model'

import { BenefitCarrier } from './BenefitCarrier.model'
import { BenefitPlan } from './BenefitPlan.model'
import { BenefitEnrollmentWindow } from './BenefitEnrollmentWindow.model'
import { BenefitEnrollment } from './BenefitEnrollment.model'
import { BenefitClaim } from './BenefitClaim.model'

export const registerBenefitsModels = async (): Promise<void> => {
  const models = [BenefitCarrier, BenefitPlan, BenefitEnrollmentWindow, BenefitEnrollment, BenefitClaim]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
