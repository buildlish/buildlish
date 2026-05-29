import { ModelRegistry } from '@buildlish/core'

export { Workspace } from './Workspace.model'
export { WorkspaceMember } from './WorkspaceMember.model'
export { Invitation } from './Invitation.model'
export { Environment } from './Environment.model'
export { Deployment } from './Deployment.model'
export { ModuleInstall } from './ModuleInstall.model'
export { Domain } from './Domain.model'
export { ApiKey } from './ApiKey.model'
export { BillingAccount } from './BillingAccount.model'
export { Subscription } from './Subscription.model'
export { UsageRecord } from './UsageRecord.model'
export { AuditEvent } from './AuditEvent.model'

import { Workspace } from './Workspace.model'
import { WorkspaceMember } from './WorkspaceMember.model'
import { Invitation } from './Invitation.model'
import { Environment } from './Environment.model'
import { Deployment } from './Deployment.model'
import { ModuleInstall } from './ModuleInstall.model'
import { Domain } from './Domain.model'
import { ApiKey } from './ApiKey.model'
import { BillingAccount } from './BillingAccount.model'
import { Subscription } from './Subscription.model'
import { UsageRecord } from './UsageRecord.model'
import { AuditEvent } from './AuditEvent.model'

export const registerPlatformModels = async (): Promise<void> => {
  ModelRegistry.register(Workspace.getTableName(), Workspace)
  ModelRegistry.register(WorkspaceMember.getTableName(), WorkspaceMember)
  ModelRegistry.register(Invitation.getTableName(), Invitation)
  ModelRegistry.register(Environment.getTableName(), Environment)
  ModelRegistry.register(Deployment.getTableName(), Deployment)
  ModelRegistry.register(ModuleInstall.getTableName(), ModuleInstall)
  ModelRegistry.register(Domain.getTableName(), Domain)
  ModelRegistry.register(ApiKey.getTableName(), ApiKey)
  ModelRegistry.register(BillingAccount.getTableName(), BillingAccount)
  ModelRegistry.register(Subscription.getTableName(), Subscription)
  ModelRegistry.register(UsageRecord.getTableName(), UsageRecord)
  ModelRegistry.register(AuditEvent.getTableName(), AuditEvent)
}
