import { ModelRegistry } from '@buildlish/core'

export { TenantQuotaPlan } from './TenantQuotaPlan.model'
export { TenantQuotaAssignment } from './TenantQuotaAssignment.model'
export { TenantQuotaUsage } from './TenantQuotaUsage.model'
export { TenantQuotaEvent } from './TenantQuotaEvent.model'

import { TenantQuotaPlan } from './TenantQuotaPlan.model'
import { TenantQuotaAssignment } from './TenantQuotaAssignment.model'
import { TenantQuotaUsage } from './TenantQuotaUsage.model'
import { TenantQuotaEvent } from './TenantQuotaEvent.model'

export const registerQuotasModels = async (): Promise<void> => {
  ModelRegistry.register(TenantQuotaPlan.getTableName(), TenantQuotaPlan)
  ModelRegistry.register(TenantQuotaAssignment.getTableName(), TenantQuotaAssignment)
  ModelRegistry.register(TenantQuotaUsage.getTableName(), TenantQuotaUsage)
  ModelRegistry.register(TenantQuotaEvent.getTableName(), TenantQuotaEvent)
}
