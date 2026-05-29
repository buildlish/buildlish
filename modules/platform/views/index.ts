import { workspaceViews, workspaceMemberViews, invitationViews } from './workspace.views'
import { environmentViews, deploymentViews, moduleInstallViews } from './environment.views'
import { domainViews, apiKeyViews } from './access.views'
import { billingAccountViews, subscriptionViews, usageRecordViews, auditEventViews } from './billing.views'

export const allPlatformViews = [
  ...workspaceViews,
  ...workspaceMemberViews,
  ...invitationViews,
  ...environmentViews,
  ...deploymentViews,
  ...moduleInstallViews,
  ...domainViews,
  ...apiKeyViews,
  ...billingAccountViews,
  ...subscriptionViews,
  ...usageRecordViews,
  ...auditEventViews,
]

export { allPlatformViews as allViews }
