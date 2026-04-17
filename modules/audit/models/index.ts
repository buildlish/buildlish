import { ModelRegistry } from '@buildlish/core'

export { AuditTrail } from './AuditTrail.model'
export { AuditPolicy } from './AuditPolicy.model'
export { ComplianceCheck } from './ComplianceCheck.model'

import { AuditTrail } from './AuditTrail.model'
import { AuditPolicy } from './AuditPolicy.model'
import { ComplianceCheck } from './ComplianceCheck.model'

export const registerAuditModels = async (): Promise<void> => {
  ModelRegistry.register(AuditTrail.getTableName(), AuditTrail)
  ModelRegistry.register(AuditPolicy.getTableName(), AuditPolicy)
  ModelRegistry.register(ComplianceCheck.getTableName(), ComplianceCheck)
}
