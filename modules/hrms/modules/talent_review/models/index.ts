import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { TalentReviewCycle } from './TalentReviewCycle.model'
export { TalentReviewBox } from './TalentReviewBox.model'
export { TalentPool } from './TalentPool.model'
export { TalentPoolMember } from './TalentPoolMember.model'
export { SuccessionPlan } from './SuccessionPlan.model'
export { CompetencyFramework } from './CompetencyFramework.model'
export { EmployeeCompetency } from './EmployeeCompetency.model'
export { CareerPath } from './CareerPath.model'

import { TalentReviewCycle } from './TalentReviewCycle.model'
import { TalentReviewBox } from './TalentReviewBox.model'
import { TalentPool } from './TalentPool.model'
import { TalentPoolMember } from './TalentPoolMember.model'
import { SuccessionPlan } from './SuccessionPlan.model'
import { CompetencyFramework } from './CompetencyFramework.model'
import { EmployeeCompetency } from './EmployeeCompetency.model'
import { CareerPath } from './CareerPath.model'

export const registerTalentReviewModels = async (): Promise<void> => {
  const models = [TalentReviewCycle, TalentReviewBox, TalentPool, TalentPoolMember, SuccessionPlan, CompetencyFramework, EmployeeCompetency, CareerPath]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
