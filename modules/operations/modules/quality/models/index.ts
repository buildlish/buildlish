import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { QualityCheckpoint } from './QualityCheckpoint.model'
export { QualityPlan } from './QualityPlan.model'
export { QualityInspection } from './QualityInspection.model'
export { QualityInspectionLine } from './QualityInspectionLine.model'
export { NonConformanceReport } from './NonConformanceReport.model'
export { CorrectiveAction } from './CorrectiveAction.model'
export { QualityAudit } from './QualityAudit.model'
export { QualityCertificate } from './QualityCertificate.model'

import { QualityCheckpoint } from './QualityCheckpoint.model'
import { QualityPlan } from './QualityPlan.model'
import { QualityInspection } from './QualityInspection.model'
import { QualityInspectionLine } from './QualityInspectionLine.model'
import { NonConformanceReport } from './NonConformanceReport.model'
import { CorrectiveAction } from './CorrectiveAction.model'
import { QualityAudit } from './QualityAudit.model'
import { QualityCertificate } from './QualityCertificate.model'

export const registerQualityModels = async (): Promise<void> => {
  // FK order: masters → operational rows.
  const models = [
    QualityCheckpoint,
    QualityPlan,
    QualityAudit,
    QualityInspection,
    QualityInspectionLine,
    NonConformanceReport,
    CorrectiveAction,
    QualityCertificate,
  ]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
