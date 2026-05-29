import { crmLeadViews } from './crmlead.views'
import { crmActivityViews } from './crmactivity.views'
import { crmPipelineViews, crmStageViews } from './crmpipeline.views'
import { crmLostReasonViews, crmTagViews } from './crmmeta.views'

// NOTE: Teams now live in operations.sales (SalesTeam) — see
// operations/modules/sales/views; attribution catalog (Sources,
// Campaigns) lives in operations.utm.
export const allCrmViews = [
  ...crmLeadViews,
  ...crmActivityViews,
  ...crmPipelineViews,
  ...crmStageViews,
  ...crmLostReasonViews,
  ...crmTagViews,
]

export { allCrmViews as allViews }
