import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { PerformanceCycle } from './PerformanceCycle.model'
export { Goal } from './Goal.model'
export { GoalCheckIn } from './GoalCheckIn.model'
export { Kpi } from './Kpi.model'
export { EmployeeKpi } from './EmployeeKpi.model'
export { Appraisal } from './Appraisal.model'
export { AppraisalRating } from './AppraisalRating.model'
export { Feedback360 } from './Feedback360.model'
export { PerformanceImprovementPlan } from './PerformanceImprovementPlan.model'

import { PerformanceCycle } from './PerformanceCycle.model'
import { Goal } from './Goal.model'
import { GoalCheckIn } from './GoalCheckIn.model'
import { Kpi } from './Kpi.model'
import { EmployeeKpi } from './EmployeeKpi.model'
import { Appraisal } from './Appraisal.model'
import { AppraisalRating } from './AppraisalRating.model'
import { Feedback360 } from './Feedback360.model'
import { PerformanceImprovementPlan } from './PerformanceImprovementPlan.model'

export const registerPerformanceModels = async (): Promise<void> => {
  const models = [PerformanceCycle, Goal, GoalCheckIn, Kpi, EmployeeKpi, Appraisal, AppraisalRating, Feedback360, PerformanceImprovementPlan]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
