export { workflowViews } from './workflow.views'
export { executionViews } from './execution.views'
export { credentialViews } from './credential.views'
export { approvalViews } from './approval.views'
export { auditViews } from './audit.views'
export { templateViews } from './template.views'

import { workflowViews } from './workflow.views'
import { executionViews } from './execution.views'
import { credentialViews } from './credential.views'
import { approvalViews } from './approval.views'
import { auditViews } from './audit.views'
import { templateViews } from './template.views'

export const allViews = [
  ...workflowViews,
  ...executionViews,
  ...credentialViews,
  ...approvalViews,
  ...auditViews,
  ...templateViews,
]
