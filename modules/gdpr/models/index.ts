import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { GdprDataSubjectRequest } from './GdprDataSubjectRequest.model'
export { GdprDataMapEntry } from './GdprDataMapEntry.model'
export { GdprDataProcessor } from './GdprDataProcessor.model'
export { GdprConsentRecord } from './GdprConsentRecord.model'
export { GdprRetentionRule } from './GdprRetentionRule.model'
export { GdprBreachLog } from './GdprBreachLog.model'
export { GdprDpiaRecord } from './GdprDpiaRecord.model'

import { GdprDataSubjectRequest } from './GdprDataSubjectRequest.model'
import { GdprDataMapEntry } from './GdprDataMapEntry.model'
import { GdprDataProcessor } from './GdprDataProcessor.model'
import { GdprConsentRecord } from './GdprConsentRecord.model'
import { GdprRetentionRule } from './GdprRetentionRule.model'
import { GdprBreachLog } from './GdprBreachLog.model'
import { GdprDpiaRecord } from './GdprDpiaRecord.model'

export const registerGdprModels = async (): Promise<void> => {
  const models = [GdprDataSubjectRequest, GdprDataMapEntry, GdprDataProcessor,
                  GdprConsentRecord, GdprRetentionRule, GdprBreachLog, GdprDpiaRecord]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
