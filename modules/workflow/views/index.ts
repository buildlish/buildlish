export { workflowViews } from './workflow.views'
export { executionViews } from './execution.views'
export { credentialViews } from './credential.views'

import { workflowViews } from './workflow.views'
import { executionViews } from './execution.views'
import { credentialViews } from './credential.views'

export const allViews = [
  ...workflowViews,
  ...executionViews,
  ...credentialViews,
]
