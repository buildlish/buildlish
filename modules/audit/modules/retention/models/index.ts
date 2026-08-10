import { ModelRegistry } from '@buildlish/core'

export { AuditRetentionPolicy } from './AuditRetentionPolicy.model'
export { AuditRollup } from './AuditRollup.model'

import { AuditRetentionPolicy } from './AuditRetentionPolicy.model'
import { AuditRollup } from './AuditRollup.model'

export const registerAuditRetentionModels = async (): Promise<void> => {
  ModelRegistry.register(AuditRetentionPolicy.getTableName(), AuditRetentionPolicy)
  ModelRegistry.register(AuditRollup.getTableName(), AuditRollup)
}
