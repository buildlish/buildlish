import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { HeadcountPlan } from './HeadcountPlan.model'
export { HrKpiSnapshot } from './HrKpiSnapshot.model'
export { HrDashboard } from './HrDashboard.model'
export { HrDashboardWidget } from './HrDashboardWidget.model'
export { HrSavedReport } from './HrSavedReport.model'

import { HeadcountPlan } from './HeadcountPlan.model'
import { HrKpiSnapshot } from './HrKpiSnapshot.model'
import { HrDashboard } from './HrDashboard.model'
import { HrDashboardWidget } from './HrDashboardWidget.model'
import { HrSavedReport } from './HrSavedReport.model'

export const registerHrAnalyticsModels = async (): Promise<void> => {
  const models = [HeadcountPlan, HrKpiSnapshot, HrSavedReport, HrDashboard, HrDashboardWidget]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
