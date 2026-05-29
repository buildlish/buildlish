import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { EmployeeChangeEvent } from './EmployeeChangeEvent.model'
export { EmployeePromotion } from './EmployeePromotion.model'
export { EmployeeTransfer } from './EmployeeTransfer.model'
export { GrievanceType } from './GrievanceType.model'
export { EmployeeGrievance } from './EmployeeGrievance.model'
export { AppointmentLetter } from './AppointmentLetter.model'
export { FullAndFinalStatement } from './FullAndFinalStatement.model'
export { FullAndFinalLine } from './FullAndFinalLine.model'

import { EmployeeChangeEvent } from './EmployeeChangeEvent.model'
import { EmployeePromotion } from './EmployeePromotion.model'
import { EmployeeTransfer } from './EmployeeTransfer.model'
import { GrievanceType } from './GrievanceType.model'
import { EmployeeGrievance } from './EmployeeGrievance.model'
import { AppointmentLetter } from './AppointmentLetter.model'
import { FullAndFinalStatement } from './FullAndFinalStatement.model'
import { FullAndFinalLine } from './FullAndFinalLine.model'

export const registerLifecycleModels = async (): Promise<void> => {
  const models = [EmployeeChangeEvent, EmployeePromotion, EmployeeTransfer, GrievanceType, EmployeeGrievance, AppointmentLetter, FullAndFinalStatement, FullAndFinalLine]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
