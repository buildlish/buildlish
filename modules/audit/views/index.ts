import { auditTrailViews } from './trail.views'
import { auditPolicyViews } from './policy.views'
import { complianceCheckViews } from './compliance.views'
import { dashboardViews } from './dashboard.views'

export const allViews = [
  ...auditTrailViews,
  ...auditPolicyViews,
  ...complianceCheckViews,
  ...dashboardViews,
]
